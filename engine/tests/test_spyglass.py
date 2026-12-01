"""Tests de la vitesse de la Spyglass, sans réseau : python -m unittest discover -s tests

Les fiches des favoris se demandent en parallèle, toutes les analyses partent d'un coup, et la lecture des favoris
commence dès la connexion à Deezer (le départ anticipé, comme le mix de l'appli).
"""
import threading
import time
import unittest
import urllib.request
from concurrent.futures import Future
from unittest import mock

from keymotion import serveur as sv


def fiche(i):
    return {"id": i, "title": f"titre {i}", "artist": {"id": i, "name": f"artiste {i}"}, "preview": "x",
            "album": {"cover_medium": f"pochette {i}"}}


class FichesFavoris(unittest.TestCase):
    def test_en_parallele_et_dans_l_ordre_des_favoris(self):
        en_cours, maxi, verrou = [0], [0], threading.Lock()

        def titre(i):
            with verrou:
                en_cours[0] += 1
                maxi[0] = max(maxi[0], en_cours[0])
            time.sleep(0.05 * (5 - i % 5))  # les réponses arrivent dans le désordre
            with verrou:
                en_cours[0] -= 1
            return fiche(i)

        with mock.patch.object(sv.deezer, "titre", titre):
            debut = time.monotonic()
            r = sv.fiches_favoris(list(range(10)))
            duree = time.monotonic() - debut
        self.assertEqual([t["id"] for t in r], list(range(10)))
        self.assertGreater(maxi[0], 1)          # plusieurs demandes en même temps
        self.assertLess(duree, 10 * 0.15 * 0.8)  # bien moins que l'une après l'autre

    def test_une_fiche_introuvable_est_sautee_et_la_progression_suit(self):
        def titre(i):
            if i == 3:
                raise sv.deezer.ErreurDeezer("/track/3 : introuvable")
            return fiche(i)

        vus = []
        with mock.patch.object(sv.deezer, "titre", titre):
            r = sv.fiches_favoris([1, 2, 3, 4], lambda fait, f: vus.append((fait, f and f["id"])))
        self.assertEqual([t["id"] for t in r], [1, 2, 4])
        self.assertEqual(sorted(n for n, _ in vus), [1, 2, 3, 4])
        self.assertIn(None, [f for _, f in vus])  # la fiche manquante compte dans la progression


class Prechauffage(unittest.TestCase):
    def test_lit_les_favoris_et_lance_leur_analyse_sans_attendre(self):
        lances = []
        with mock.patch.object(sv.compte, "favoris", lambda id_session, n: {"ids": [1, 2, 3], "total": 3}), \
                mock.patch.object(sv.deezer, "titre", fiche), \
                mock.patch.object(sv.cache, "lancer", lambda titres: lances.append([t["id"] for t in titres]) or {}):
            sv.prechauffer("session")
        self.assertEqual(lances, [[1, 2, 3]])

    def test_une_panne_ne_fait_rien_tomber(self):
        with mock.patch.object(sv.compte, "favoris", side_effect=sv.compte.ErreurCompte("pas connecté à Deezer")):
            sv.prechauffer("session")  # aucune exception : la Spyglass refera tout elle-même

    def test_le_retour_de_connexion_lance_le_prechauffage(self):
        from http.server import ThreadingHTTPServer
        serveur = ThreadingHTTPServer(("127.0.0.1", 0), sv.Api)
        self.addCleanup(serveur.server_close)
        threading.Thread(target=serveur.serve_forever, daemon=True).start()
        self.addCleanup(serveur.shutdown)
        lance = threading.Event()

        class SansSuivre(urllib.request.HTTPRedirectHandler):
            def redirect_request(self, *a, **k):
                return None

        with mock.patch.object(sv.compte, "rappel", lambda id_session, code, etat: None), \
                mock.patch.object(sv, "prechauffer", lambda id_session: lance.set()):
            ouvreur = urllib.request.build_opener(SansSuivre)
            try:
                ouvreur.open(f"http://127.0.0.1:{serveur.server_port}/callback?code=c&state=e", timeout=5)
            except urllib.error.HTTPError as e:
                self.assertEqual(e.code, 302)
                e.close()
            self.assertTrue(lance.wait(2))


class AnalysesDUnCoup(unittest.TestCase):
    def test_la_spyglass_lance_toutes_les_analyses_ensemble(self):
        appels = []

        def lancer(titres):
            appels.append(len(titres))
            futurs = {}
            for t in titres:
                f = Future()
                f.set_result({"id": t["id"], "erreur": "test"})
                futurs[t["id"]] = f
            return futurs

        class Fouille(dict):  # garde chaque étape de la progression, comme l'appli qui la lit
            def __init__(self):
                super().__init__()
                self.etapes = []

            def update(self, *a, **k):
                super().update(*a, **k)
                self.etapes.append((self.get("etape"), self.get("fait")))

        fouille = Fouille()
        with mock.patch.object(sv.compte, "favoris", lambda id_session, n: {"ids": list(range(1, 21)), "total": 20}), \
                mock.patch.object(sv.deezer, "titre", fiche), \
                mock.patch.object(sv.cache, "lancer", lancer):
            sv._longue_vue(fouille, "session", {}, 5, "fr")
        self.assertEqual(appels, [20])           # un seul envoi, pas des lots de 6
        self.assertEqual(max(f for e, f in fouille.etapes if e == "titres"), 20)   # les fiches, jusqu'au bout
        self.assertEqual(max(f for e, f in fouille.etapes if e == "analyse"), 20)  # les analyses, jusqu'au bout
        self.assertEqual(len(fouille["pochettes"]), 20)
        self.assertEqual(fouille["etape"], "erreur")  # aucun titre écouté ici : Mo le dit, comme avant


def apres(secondes, valeur):
    """Un Future qui se résout tout seul au bout de `secondes`."""
    f = Future()
    threading.Timer(secondes, f.set_result, args=(valeur,)).start()
    return f


class Budget(unittest.TestCase):
    def test_continue_avec_ce_qui_est_pret_au_bout_du_budget(self):
        futurs = {i: apres(0.01, {"id": i}) for i in range(4)}
        futurs[9] = apres(2.0, {"id": 9})  # une analyse lente
        debut = time.monotonic()
        prets = sv.attendre(futurs, 0.2, 3)
        self.assertLess(time.monotonic() - debut, 1.0)
        self.assertEqual(sorted(prets), [0, 1, 2, 3])

    def test_attend_au_dela_du_budget_tant_qu_il_n_y_a_pas_le_minimum(self):
        futurs = {1: apres(0.01, {"id": 1}), 2: apres(0.3, {"id": 2}), 3: apres(0.4, {"id": 3})}
        prets = sv.attendre(futurs, 0.05, 3)
        self.assertEqual(sorted(prets), [1, 2, 3])

    def test_les_erreurs_ne_comptent_pas_dans_le_minimum(self):
        futurs = {1: apres(0.01, {"id": 1, "erreur": "x"}), 2: apres(0.01, {"id": 2}), 3: apres(0.3, {"id": 3})}
        prets = sv.attendre(futurs, 0.05, 2)
        self.assertEqual(sorted(prets), [1, 2, 3])

    def test_s_arrete_des_que_tout_est_fini(self):
        futurs = {i: apres(0.01, {"id": i}) for i in range(3)}
        debut = time.monotonic()
        vus = []
        self.assertEqual(len(sv.attendre(futurs, 5, 3, vus.append)), 3)
        self.assertLess(time.monotonic() - debut, 1.0)
        self.assertEqual(vus[-1], 3)


if __name__ == "__main__":
    unittest.main()


class PrechaufferTitres(unittest.TestCase):
    def test_analyse_les_titres_et_leurs_candidats_sans_attendre(self):
        lances, fait = [], threading.Event()

        def lancer(titres):
            lances.append([t["id"] for t in titres])
            if len(lances) == 2:
                fait.set()
            return {}

        with mock.patch.object(sv.deezer, "titre", fiche), mock.patch.object(sv.cache, "lancer", lancer), \
                mock.patch.object(sv, "candidats_emergents", lambda titres: ([fiche(100), fiche(101)], {})):
            self.assertEqual(sv.route_prechauffer({"ids": [1, 2]}), {"lance": 2})
            self.assertTrue(fait.wait(2))
        self.assertEqual(lances, [[1, 2], [100, 101]])

    def test_refuse_des_ids_mal_formes(self):
        for corps in ({}, {"ids": []}, {"ids": "1"}, {"ids": [True]}):
            with self.assertRaises(ValueError):
                sv.route_prechauffer(corps)

    def test_le_budget_est_verifie_avant_deezer(self):
        with self.assertRaises(ValueError):
            sv.calculer_playlist({"seeds": [1], "budget_s": 0})

    def test_sans_budget_le_mix_attend_au_plus_le_budget_par_defaut(self):
        with mock.patch.object(sv, "_seeds", return_value=[{"id": 1}]), mock.patch.object(sv, "composer", return_value={"tracks": []}) as composer:
            sv.calculer_playlist({"seeds": [1]})
            self.assertEqual(composer.call_args.kwargs["budget"], sv.PLAYLIST_BUDGET_S)
            sv.calculer_playlist({"seeds": [1], "budget_s": 20})
            self.assertEqual(composer.call_args.kwargs["budget"], 20)

    def test_un_mix_sans_emergent_ne_se_garde_pas(self):
        sans = {"tracks": [{"id": 1, "emerging": False}]}
        avec = {"tracks": [{"id": 1, "emerging": False}, {"id": 2, "emerging": True}]}
        with mock.patch.object(sv, "calculer_playlist", side_effect=[sans, avec, sans]) as calcul:
            corps = {"seeds": [987654321]}
            self.assertEqual(sv.route_playlist(corps), sans)  # pas gardé : la demande suivante recalcule
            self.assertEqual(sv.route_playlist(corps), avec)  # gardé
            self.assertEqual(sv.route_playlist(corps), avec)
            self.assertEqual(calcul.call_count, 2)
        sv._playlists.clear()


class DejaAimes(unittest.TestCase):
    def test_au_plus_un_titre_deja_aime_le_premier(self):
        cands = [{"id": i} for i in (1, 2, 3, 4, 5)]
        self.assertEqual([c["id"] for c in sv.au_plus_un_deja_aime(cands, {2, 4, 5})], [1, 2, 3])
        self.assertEqual([c["id"] for c in sv.au_plus_un_deja_aime(cands, set())], [1, 2, 3, 4, 5])

    def test_composer_ecarte_les_autres_favoris_avant_le_classement(self):
        vus = []
        titres, cands = [fiche(1)], [fiche(i) for i in (10, 11, 12, 13)]

        def playlist(seeds, candidats, base, reglages, **k):
            vus.extend(c["id"] for c in candidats)
            return {"aimes": [], "emergents": [], "veine": [], "profil": {}, "poids": {}, "reglages": []}

        with mock.patch.object(sv, "candidats_emergents", lambda t: (cands, {})), \
                mock.patch.object(sv.cache, "lancer", lambda t: {}), \
                mock.patch.object(sv.cache, "squelettes", lambda t: {x["id"]: {"id": x["id"]} for x in t}), \
                mock.patch.object(sv, "base", lambda: []), mock.patch.object(sv.veine, "playlist", playlist):
            sv.composer(titres, {}, 5, "en", time.monotonic(), aimes={11, 12, 13})
        self.assertEqual(vus, [10, 11])
