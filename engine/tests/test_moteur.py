"""Tests de la logique du moteur, sans audio : python -m unittest discover -s tests"""
import io
import json
import unittest
from pathlib import Path
from unittest import mock

from keymotion import squelette as sq
from keymotion import serveur as sv
from keymotion import veine as ve
from test_donnees import brut


def boucle(*labs, duree=2.0):
    return [[lab, i * duree, (i + 1) * duree] for i, lab in enumerate(labs)]


def faux(id_, traits, tempo=100.0, air=0.4, couches=("basse", "harmonie", "rythme", "tempo", "gamme"), basse=None):
    """Un squelette minimal : seules les couches citées sont mesurées."""
    s = {"id": id_, "titre": f"titre {id_}", "artiste": {"id": id_, "nom": f"artiste {id_}"}, "traits": traits}
    for c in ("basse", "harmonie", "rythme", "tempo", "gamme", "melodie"):
        s[c] = None
    for c in couches:
        s[c] = {"bpm": tempo} if c == "tempo" else {"air": air, "contretemps": 0.3} if c == "rythme" else {}
    if basse is not None:
        s["basse"] = basse  # sinon {} : couche non mesurée
    return s


class Harmonie(unittest.TestCase):
    def test_lire_accord(self):
        self.assertEqual(sq.lire_accord("A:min7"), (9, "m", True))
        self.assertEqual(sq.lire_accord("C:maj"), (0, "M", False))
        self.assertEqual(sq.lire_accord("F#:maj"), (6, "M", False))
        self.assertEqual(sq.lire_accord("Bb:7"), (10, "M", True))
        self.assertEqual(sq.lire_accord("B:dim")[1], "d")

    def test_tonalite(self):
        self.assertEqual(sq.tonalite([(0, "M"), (7, "M"), (9, "m"), (5, "M")])["nom"], "do majeur")
        self.assertEqual(sq.tonalite([(9, "m"), (7, "M"), (5, "M"), (4, "M")])["nom"], "la mineur")

    def test_chiffres(self):
        self.assertEqual([sq.chiffrer(*a, 0) for a in [(9, "m"), (10, "M"), (11, "d"), (3, "M")]],
                         ["vi", "bVII", "vii°", "bIII"])

    def test_boucle_pop_sans_cadence_rompue(self):
        h = sq.decrire_harmonie(boucle("C:maj", "G:maj", "A:min", "F:maj") * 2, ibi=0.5)
        self.assertIn("boucle_pop", h["suites"])
        self.assertNotIn("cadence_rompue", h["suites"])  # le V–vi n'est qu'un morceau de la boucle
        self.assertEqual(h["rythme_harmonique"], 4.0)
        self.assertFalse(h["accords_descendent"])

    def test_andalouse_et_accords_qui_descendent(self):
        h = sq.decrire_harmonie(boucle("A:min", "G:maj", "F:maj", "E:maj"), ibi=0.5)
        self.assertIn("andalouse", h["suites"])
        self.assertTrue(h["accords_descendent"])

    def test_cadence_IV_V_I(self):
        h = sq.decrire_harmonie(boucle("C:maj", "F:maj", "G:maj", "C:maj"), ibi=0.5)
        self.assertIn("IV-V-I", h["suites"])

    def test_andalouse_meme_si_le_premier_accord_est_lu_majeur(self):
        h = sq.decrire_harmonie(boucle("G#:maj", "F#:maj", "E:maj", "D#:maj"), ibi=0.5)  # Hit the Road Jack mal lu
        self.assertIn("andalouse", h["suites"])

    def test_deux_boucles_on_garde_la_plus_frequente(self):
        # Zombie : mi m, do, sol, ré (vi IV I V) avec un sol en trop qui fabrique une fausse rotation des années 50
        h = sq.decrire_harmonie(boucle("E:min", "C:maj", "G:maj", "D:maj", "E:min", "C:maj", "G:maj", "D:maj",
                                       "G:maj", "E:min", "C:maj", "G:maj", "D:maj"), ibi=0.5)
        self.assertIn("boucle_pop", h["suites"])
        self.assertNotIn("annees_50", h["suites"])

    def test_tempo_compte_precis_malgre_l_arrondi_et_un_temps_manque(self):
        temps = [round(i * 60 / 127 / 0.02) * 0.02 for i in range(40)]  # Beat This! arrondit au 1/50 s
        self.assertAlmostEqual(sq.decrire_tempo(temps)["bpm"], 127, delta=0.5)  # l'écart médian donnait 130,4
        del temps[20]  # un temps manqué
        self.assertAlmostEqual(sq.decrire_tempo(temps)["bpm"], 127, delta=0.5)
        self.assertNotIn("ressenti", sq.decrire_tempo(temps))  # on ne choisit pas entre les deux lectures

    def test_les_deux_lectures_d_un_tempo(self):
        base = [faux(100 + i, [], tempo=60 + 5 * i) for i in range(20)]
        ech, prof = ve.echelles(base), ve.profil_complet([faux(1, [], tempo=70)])
        moitie = ve.similarites(faux(2, [], tempo=140), prof, ech)["tempo"]
        autre = ve.similarites(faux(3, [], tempo=100), prof, ech)["tempo"]
        meme = ve.similarites(faux(4, [], tempo=70), prof, ech)["tempo"]
        self.assertGreater(moitie, autre)  # 140 compté se vit comme 70 : plus proche de 70 que ne l'est 100
        self.assertLess(moitie, meme)      # mais un peu moins proche que 70 lui-même

    def test_boucle_pop_ecrite_en_mineur(self):
        # la m, fa, do, sol, la m : la tonalité sort en la mineur (i bVI bIII bVII i), c'est pourtant la boucle pop
        h = sq.decrire_harmonie(boucle("A:min", "F:maj", "C:maj", "G:maj", "A:min"), ibi=0.5)
        self.assertEqual(h["tonalite"]["mode"], "mineur")
        self.assertIn("boucle_pop", h["suites"])

    def test_pas_de_trait_rapide(self):
        f = {"basse": None, "harmonie": None, "gamme": None, "rythme": None, "tempo": {"bpm": 200.0}}
        self.assertNotIn("rapide", sq.traits(f))
        for bpm in (136.0, 61.2, 73.0):  # Beat It ; un rap compté à moitié ; Let It Be : aucun trait de tempo affirmé
            self.assertEqual(sq.traits({**f, "tempo": {"bpm": bpm}}), [])
        self.assertNotIn("lent", sq.TRAITS)
        self.assertNotIn("rapide", sq.TRAITS)

    def test_trop_peu_d_accords(self):
        self.assertIsNone(sq.decrire_harmonie(boucle("C:maj"), ibi=0.5))


class Basse(unittest.TestCase):
    def test_une_seule_descente_suffit(self):
        # Les 5 titres validés à l'oreille n'ont qu'une descente chacun dans leur extrait de 30 s.
        f = {"basse": {"descentes": 1, "montees": 0, "sauts": 0.1, "nb_intervalles": 30},
             "harmonie": None, "gamme": None, "rythme": None, "tempo": None}
        self.assertIn("basse_descend", sq.traits(f))
        f["basse"]["descentes"] = 0
        self.assertNotIn("basse_descend", sq.traits(f))

    def test_series(self):
        self.assertEqual(sq.series([-1, -2, -2, 3, -1, -1, -2, -2], {-1, -2}), [3, 4])
        self.assertEqual(sq.series([], {-1, -2}), [])


class Veine(unittest.TestCase):
    def test_hasard(self):
        self.assertAlmostEqual(ve.hasard(5, 5, 0.1), 1e-5)
        self.assertAlmostEqual(ve.hasard(0, 3, 0.4), 1.0)

    def test_veine_garde_le_rare_et_laisse_le_banal(self):
        base = [faux(100 + i, ["basse_descend"] if i < 2 else ["majeur"]) for i in range(20)]
        seeds = [faux(i, ["basse_descend", "majeur"] if i < 4 else ["majeur"]) for i in range(5)]
        traits = [v["trait"] for v in ve.veine(seeds, ve.frequences(base))]
        self.assertEqual(traits, ["basse_descend"])  # majeur : présent partout dans la base, donc pas distinctif

    def test_couche_non_mesuree_ne_compte_pas(self):
        base = [faux(100 + i, []) for i in range(20)]
        seeds = [faux(1, ["basse_descend"]), faux(2, ["basse_descend"]), faux(3, [], couches=("tempo",))]
        v = ve.veine(seeds, ve.frequences(base))[0]
        self.assertEqual(v["part"], "2 sur 2")  # le titre sans basse mesurée n'est pas compté comme « sans »

    def test_reglages_tenus_et_relaches(self):
        prof = {"tempo": 100.0, "air": 0.4, "contretemps": 0.3}
        lents = [faux(i, [], tempo=80) for i in range(2)] + [faux(9, [], tempo=120)]
        garde, notes = ve.appliquer(lents, [], prof, {"tempo": "plus_lent"})
        self.assertEqual(sorted(c["id"] for c in garde), [0, 1])
        self.assertTrue(notes[0]["tenu"])
        un_seul = [faux(0, [], tempo=80), faux(1, [], tempo=120), faux(2, [], tempo=125)]
        garde, notes = ve.appliquer(un_seul, [], prof, {"tempo": "plus_lent"})
        self.assertEqual(len(garde), 3)  # un seul titre plus lent : le réglage est relâché, et signalé
        self.assertFalse(notes[0]["tenu"])

    def test_tempo_et_air_ensemble(self):
        prof = {"tempo": 100.0, "air": 0.4, "contretemps": 0.3}
        c = [faux(0, [], tempo=80, air=0.6), faux(1, [], tempo=80, air=0.6), faux(2, [], tempo=130, air=0.6),
             faux(3, [], tempo=80, air=0.2)]
        garde, notes = ve.appliquer(c, [], prof, {"tempo": "plus_lent", "air": "plus_aere"})
        self.assertEqual(sorted(x["id"] for x in garde), [0, 1])
        self.assertTrue(all(n["tenu"] for n in notes))

    def test_garder_la_basse(self):
        v = [{"trait": "basse_descend", "couche": "basse"}]
        c = [faux(0, ["basse_descend"]), faux(1, ["basse_descend"]), faux(2, [])]
        garde, _ = ve.appliquer(c, v, {"tempo": None, "air": None, "contretemps": None}, {"garder": ["basse"]})
        self.assertEqual(sorted(x["id"] for x in garde), [0, 1])

    def test_playlist_un_artiste_une_fois_meme_avec_deux_fiches(self):
        base = [faux(100 + i, ["basse_descend"] if i < 2 else []) for i in range(20)]
        seeds = [faux(i, ["basse_descend"]) for i in range(3)]
        cands = [faux(10, ["basse_descend"]), faux(11, ["basse_descend"]), faux(12, [])]
        cands[1]["artiste"] = {"id": 999, "nom": "ARTISTE 10"}  # autre fiche Deezer, même nom
        self.assertEqual([e["id"] for e in ve.playlist(seeds, cands, base)["emergents"]], [10, 12])

    def test_la_raison_cite_un_titre_de_la_playlist(self):
        base = [faux(100 + i, [], tempo=70 + 4 * i) for i in range(20)]
        traits = [["basse_descend"], [], ["basse_descend"], ["basse_descend"], []]
        seeds = [faux(i, t, tempo=200 if i == 0 else 100) for i, t in enumerate(traits)]  # le titre 0 te ressemble le moins
        r = ve.playlist(seeds, [faux(10, ["basse_descend"])], base)
        self.assertNotIn(0, [a["id"] for a in r["aimes"]])
        cite = r["emergents"][0]["raisons"][0]
        self.assertIn("La basse descend", cite)
        self.assertIn("« titre 2 »", cite)  # le titre 0 a aussi la basse qui descend, mais il n'est pas dans la playlist

    def test_paire_squelette_le_plus_proche_face_au_plus_eloigne(self):
        base = [faux(100 + i, [], tempo=70 + 4 * i, air=0.2 + 0.02 * i) for i in range(20)]
        seeds = [faux(i, []) for i in range(3)]  # tempo 100, air 0,4
        c = [faux(10, [], tempo=100), faux(11, [], tempo=180, air=0.8), faux(12, [], tempo=104), faux(13, [], tempo=170, air=0.7)]
        r = ve.paires_test(seeds, c, base, origines={10: 1, 11: 1, 12: 2, 13: 2})
        p = r["paires"][0]
        self.assertEqual(p["trait"], "squelette")
        self.assertTrue(p["meme_voisinage"])
        self.assertGreater(p["scores"]["avec"], p["scores"]["sans"])  # « avec » : le plus proche de tout ton squelette
        self.assertEqual(set(p["similarites"]), {"avec", "sans"})
        self.assertEqual(r["poids"], {k: 0.2 for k in ve.COUCHES})  # au point zéro, chaque couche compte autant

    def test_paire_couche_et_aucun_titre_reutilise(self):
        base = [faux(100 + i, [], tempo=70 + 4 * i, air=0.2 + 0.02 * i) for i in range(20)]
        seeds = [faux(i, []) for i in range(3)]
        c = [faux(10, [], tempo=100), faux(11, [], tempo=180, air=0.8),     # écart sur tout : la paire squelette
             faux(12, [], tempo=100, air=0.4), faux(13, [], tempo=150, air=0.4)]  # même rythme, tempo différent
        paires = ve.paires_test(seeds, c, base)["paires"]
        ids = [i for p in paires for i in (p["avec"], p["sans"])]
        self.assertEqual(len(ids), len(set(ids)))
        couche = next(p for p in paires if p["trait"] == "couche:tempo")
        self.assertEqual((couche["avec"], couche["sans"]), (12, 13))  # même rythme : seule la couche tempo les sépare

    def test_poids_egaux_au_point_zero_et_poids_refuses(self):
        egal = {k: 0.2 for k in ve.COUCHES}
        self.assertEqual(ve.normaliser_poids(), egal)
        self.assertEqual(ve.normaliser_poids({}), egal)  # rien de classé : chaque couche compte autant
        self.assertEqual(ve.normaliser_poids({"rythme": 0}), egal)  # que des zéros : pareil
        self.assertEqual(ve.normaliser_poids({"rythme": 3, "basse": 1}),  # ramenés à 1 ; une couche absente vaut 0
                         {"harmonie": 0, "basse": 0.25, "rythme": 0.75, "tempo": 0, "gamme": 0})
        for mauvais in ({"melodie": 1}, {"basse": -1}, {"basse": "beaucoup"}, {"basse": float("nan")}, ["basse"]):
            with self.assertRaises(ValueError):
                ve.normaliser_poids(mauvais)

    def test_une_couche_non_mesuree_ne_compte_ni_pour_ni_contre(self):
        self.assertEqual(ve.note({"basse": 0.8, "tempo": None, "rythme": None, "harmonie": None, "gamme": None},
                                 ve.normaliser_poids()), 0.8)

    def test_les_poids_changent_le_classement_dans_les_deux_sens(self):
        b = lambda d: {"descentes": d, "montees": 0, "conjoints": 0.5, "sauts": 0.1, "chromatisme": 0.1, "nb_intervalles": 20}
        base = [faux(100 + i, [], tempo=70 + 4 * i, basse=b(i % 4)) for i in range(20)]
        seeds = [faux(i, [], tempo=100, basse=b(3)) for i in range(3)]
        bonne_basse = faux(10, [], tempo=150, basse=b(3))   # la basse de tes titres, pas leur tempo
        bon_tempo = faux(11, [], tempo=100, basse=b(0))     # leur tempo, pas leur basse
        premier = lambda poids: ve.playlist(seeds, [bonne_basse, bon_tempo], base, poids=poids)["emergents"][0]["id"]
        self.assertEqual(premier({"basse": 5}), 10)
        self.assertEqual(premier({"tempo": 5}), 11)

    def test_commande_en_anglais(self):
        r = ve.lire_commande("Keep this bass, try something slower")
        self.assertEqual((r["garder"], r["tempo"], r["air"]), (["basse"], "plus_lent", None))
        r = ve.lire_commande("faster and denser please")
        self.assertEqual((r["tempo"], r["air"]), ("plus_rapide", "plus_dense"))

    def test_raisons_en_anglais(self):
        base = [faux(100 + i, []) for i in range(20)]
        seeds = [faux(i, ["basse_descend"]) for i in range(3)]
        r = ve.playlist(seeds, [faux(10, ["basse_descend"])], base, langue="en")
        self.assertTrue(r["emergents"][0]["raisons"][0].startswith("The bass walks down step by step, like in “titre"))
        self.assertEqual(r["veine"][0]["phrase"], "the bass walks down step by step")

    def test_commande(self):
        r = ve.lire_commande("Garde cette basse, essaie quelque chose de plus lent.")
        self.assertEqual((r["garder"], r["tempo"], r["air"]), (["basse"], "plus_lent", None))
        self.assertEqual(ve.lire_commande("plus rapide et plus dense")["tempo"], "plus_rapide")
        self.assertEqual(ve.lire_commande("rien de spécial"), {"garder": [], "tempo": None, "air": None})

    def test_playlist_trois_plus_deux_sans_doublon_d_artiste(self):
        base = [faux(100 + i, ["basse_descend"] if i < 2 else []) for i in range(20)]
        seeds = [faux(i, ["basse_descend"] if i < 3 else []) for i in range(5)]
        cands = [faux(10, ["basse_descend"]), faux(11, ["basse_descend"]), faux(12, [])]
        cands[1]["artiste"] = cands[0]["artiste"]  # même artiste : un seul des deux
        r = ve.playlist(seeds, cands, base)
        self.assertEqual(len(r["aimes"]), 3)
        self.assertEqual([e["id"] for e in r["emergents"]], [10, 12])
        self.assertIn("comme dans « titre 0 »", r["emergents"][0]["raisons"][0])



def mesure(id_, kick=0.2, conjoints=0.6):
    """Un squelette avec une batterie et une basse chiffrées, pour les priorités."""
    s = faux(id_, [])
    s["rythme"] = {"kick": kick, "caisse": 0.1, "charleston": 0.5, "contretemps": 0.3, "air": 0.4}
    s["basse"] = {"descentes": 0, "montees": 0, "conjoints": conjoints, "sauts": 0.1, "chromatisme": 0.1}
    return s


class UnSeulTitre(unittest.TestCase):
    def test_raisons_au_singulier_avec_un_seul_titre(self):
        base = [faux(100 + i, []) for i in range(20)]
        for langue, un, plusieurs in (("en", "as your song", "as your songs"), ("fr", "que ton titre", "que tes titres")):
            seul = ve.playlist([faux(1, [])], [faux(10, [])], base, langue=langue)["emergents"][0]["raisons"]
            self.assertTrue(any(un in r for r in seul), seul)
            self.assertFalse(any(plusieurs in r for r in seul), seul)
            trois = ve.playlist([faux(i, []) for i in range(3)], [faux(10, [])], base, langue=langue)["emergents"][0]["raisons"]
            self.assertTrue(any(plusieurs in r for r in trois), trois)

    def test_un_seul_titre_ne_fait_pas_de_veine(self):
        # La veine reste ce que plusieurs titres partagent : un trait d'un seul titre n'y entre pas.
        base = [faux(100 + i, []) for i in range(20)]
        self.assertEqual(ve.veine([faux(1, ["basse_descend"])], ve.frequences(base)), [])


class Voix(unittest.TestCase):
    WAV = b"RIFF\x24\x00\x00\x00WAVEfmt "

    def setUp(self):
        import tempfile
        from keymotion import voix
        self.voix, self.dossier = voix, tempfile.TemporaryDirectory()
        self.addCleanup(self.dossier.cleanup)
        p = mock.patch.object(voix, "DOSSIER", Path(self.dossier.name))
        p.start()
        self.addCleanup(p.stop)

    def _reponse(self, corps):
        r = mock.MagicMock()
        r.__enter__.return_value.read.return_value = corps
        return r

    def test_sans_cle_la_voix_est_refusee(self):
        with mock.patch.dict("os.environ", {}, clear=True), self.assertRaises(self.voix.ErreurVoix):
            self.voix.dire("Mo dug up someone.")

    def test_texte_vide_ou_trop_long_refuse_avant_gradium(self):
        with mock.patch.dict("os.environ", {"GRADIUM_API_KEY": "x"}), mock.patch("urllib.request.urlopen") as appel:
            for texte in ("", "   ", "a" * 601):
                with self.assertRaises(ValueError):
                    self.voix.dire(texte)
            appel.assert_not_called()

    def test_une_phrase_n_est_fabriquee_qu_une_fois(self):
        with mock.patch.dict("os.environ", {"GRADIUM_API_KEY": "x"}), \
                mock.patch("urllib.request.urlopen", return_value=self._reponse(self.WAV)) as appel:
            self.assertEqual(self.voix.dire("Mo dug up  someone."), self.WAV)
            self.assertEqual(self.voix.dire("Mo dug up someone."), self.WAV)  # mêmes mots, espaces près
            self.assertEqual(appel.call_count, 1)

    def test_jamais_plus_de_deux_voix_a_la_fois(self):
        import threading
        import time
        en_cours, pic, verrou = [0], [0], threading.Lock()

        def ouvrir(*a, **k):  # un Gradium qui prend son temps : on compte les voix fabriquées en même temps
            with verrou:
                en_cours[0] += 1
                pic[0] = max(pic[0], en_cours[0])
            time.sleep(0.05)
            with verrou:
                en_cours[0] -= 1
            return self._reponse(self.WAV)

        with mock.patch.dict("os.environ", {"GRADIUM_API_KEY": "x"}), mock.patch("urllib.request.urlopen", ouvrir):
            fils = [threading.Thread(target=self.voix.dire, args=(f"Phrase {i}.",)) for i in range(5)]
            [f.start() for f in fils]
            [f.join() for f in fils]
        self.assertEqual(pic[0], 2)

    def test_la_limite_de_gradium_atteinte_on_reessaie(self):
        import urllib.error
        plein = urllib.error.HTTPError(self.voix.TTS, 400, "Bad Request", {},
                                       io.BytesIO(b'{"detail":"Concurrency limit exceeded: 2 active sessions"}'))
        with mock.patch.dict("os.environ", {"GRADIUM_API_KEY": "x"}), mock.patch.object(self.voix.time, "sleep"), \
                mock.patch("urllib.request.urlopen", side_effect=[plein, self._reponse(self.WAV)]) as appel:
            self.assertEqual(self.voix._gradium("Mo dug up someone."), self.WAV)
        self.assertEqual(appel.call_count, 2)

    def test_un_200_qui_n_est_pas_un_son_n_est_pas_garde(self):
        with mock.patch.dict("os.environ", {"GRADIUM_API_KEY": "x"}), \
                mock.patch("urllib.request.urlopen", return_value=self._reponse(b'{"error": "quota"}')):
            with self.assertRaises(self.voix.ErreurVoix):
                self.voix.dire("Mo dug up someone.")
        self.assertEqual(list(Path(self.dossier.name).rglob("*")), [])


class Pannes(unittest.TestCase):
    """Une panne réseau devient l'erreur de son module, et le serveur répond toujours (jamais une connexion coupée)."""

    def setUp(self):
        import urllib.error
        self.coupure = urllib.error.URLError("_ssl.c:983: The handshake operation timed out")
        p = mock.patch.object(sv.deezer.time, "sleep")
        p.start()
        self.addCleanup(p.stop)

    def _reponse(self, corps):
        r = mock.MagicMock()
        r.__enter__.return_value = io.BytesIO(corps)
        return r

    def test_deezer_reessaie_une_fois_apres_une_coupure(self):
        with mock.patch("urllib.request.urlopen", side_effect=[self.coupure, self._reponse(b'{"data": [1]}')]) as appel:
            self.assertEqual(sv.deezer._appel_reseau("/chart", "https://api.deezer.com/chart"), {"data": [1]})
        self.assertEqual(appel.call_count, 2)

    def test_deezer_deux_coupures_donnent_une_erreur_deezer(self):
        with mock.patch("urllib.request.urlopen", side_effect=[self.coupure, self.coupure]) as appel:
            with self.assertRaises(sv.deezer.ErreurDeezer):
                sv.deezer._appel_reseau("/chart", "https://api.deezer.com/chart")
        self.assertEqual(appel.call_count, 2)

    def test_deezer_une_page_qui_n_est_pas_du_json(self):
        with mock.patch("urllib.request.urlopen", side_effect=lambda *a, **k: self._reponse(b"<html>502</html>")):
            with self.assertRaises(sv.deezer.ErreurDeezer):
                sv.deezer._appel_reseau("/chart", "https://api.deezer.com/chart")

    def test_un_extrait_injoignable_ne_fait_pas_tomber_le_lot(self):
        with mock.patch.object(sv.cache.deezer, "telecharger", side_effect=self.coupure):
            r = sv.cache._analyser_titre({"id": 7, "preview": "https://cdn/x.mp3", "title": "t", "artist": {"id": 1, "name": "a"}})
        self.assertEqual(r["id"], 7)
        self.assertIn("extrait injoignable", r["erreur"])

    def test_le_compte_deezer_coupe_devient_une_erreur_de_compte(self):
        from keymotion import compte
        with mock.patch("urllib.request.urlopen", side_effect=self.coupure), self.assertRaises(compte.ErreurCompte):
            compte._poster("https://oauth.deezer.com/token", {})

    def test_gradium_qui_raccroche_devient_une_erreur_de_voix(self):
        from keymotion import voix
        with mock.patch.dict("os.environ", {"GRADIUM_API_KEY": "x"}), \
                mock.patch("urllib.request.urlopen", side_effect=ConnectionResetError()), self.assertRaises(voix.ErreurVoix):
            voix._gradium("Mo dug up someone.")

    def test_le_serveur_repond_toujours(self):
        import http.client
        import threading
        from http.server import ThreadingHTTPServer
        serveur = ThreadingHTTPServer(("127.0.0.1", 0), sv.Api)
        threading.Thread(target=serveur.serve_forever, daemon=True).start()
        self.addCleanup(serveur.server_close)
        self.addCleanup(serveur.shutdown)

        def demander(methode, chemin):
            c = http.client.HTTPConnection("127.0.0.1", serveur.server_address[1], timeout=5)
            c.request(methode, chemin, body=b"{}" if methode == "POST" else None)
            r = c.getresponse()
            return r.status, json.loads(r.read())

        def boum(*a, **k):
            raise RuntimeError("imprévu")

        with mock.patch.object(sv.traceback, "print_exc"):
            with mock.patch.dict(sv.ROUTES, {"/boum": boum}):
                self.assertEqual(demander("POST", "/boum")[0], 500)
            with mock.patch.object(sv.deezer, "appel", boum):
                self.assertEqual(demander("GET", "/recherche?q=x")[0], 500)
            with mock.patch.object(sv.deezer, "appel", side_effect=sv.deezer.ErreurDeezer("/artist/1 : Deezer ne répond pas")):
                statut, corps = demander("GET", "/artiste/1")
                self.assertEqual((statut, "Deezer ne répond pas" in corps["erreur"]), (502, True))


class AccesDemo(unittest.TestCase):
    def test_seule_la_playlist_autorisee_et_bornee_atteint_le_moteur(self):
        def demander(chemin, corps, jeton=""):
            api = object.__new__(sv.ApiDemo)
            api.path = chemin
            api.headers = {"Authorization": jeton, "Content-Length": str(len(corps))}
            api.rfile = io.BytesIO(corps)
            api._repondre = mock.Mock()
            api.log_message = mock.Mock()
            api._post()
            return api._repondre.call_args.args

        with mock.patch.dict("os.environ", {"KEYMOTION_DEMO_TOKEN": "demo-test"}), \
                mock.patch.object(sv, "route_playlist", return_value={}) as playlist:
            self.assertEqual(demander("/playlist", b'{"seeds":[1]}')[0], 401)
            self.assertEqual(demander("/retour", b"{}", "Bearer demo-test")[0], 404)
            self.assertEqual(demander("/playlist", b'{"seeds":[1,2,3,4]}', "Bearer demo-test")[0], 400)
            self.assertEqual(demander("/playlist", b'{"seeds":[1],"installation_id":"bad"}', "Bearer demo-test")[0], 400)
            self.assertTrue(sv._mix_en_cours.acquire(blocking=False))
            try:
                self.assertEqual(demander("/playlist", b'{"seeds":[1]}', "Bearer demo-test")[0], 503)
            finally:
                sv._mix_en_cours.release()
            statut, corps = demander("/playlist", b'{"seeds":[1]}', "Bearer demo-test")
            self.assertEqual(statut, 200)
            identifiant = corps["installation_id"]
            requete = json.dumps({"seeds": [1], "installation_id": identifiant}).encode()
            self.assertEqual(demander("/playlist", requete, "Bearer demo-test"), (200, corps))
            self.assertNotEqual(demander("/playlist", b'{"seeds":[1]}', "Bearer demo-test")[1]["installation_id"], identifiant)
            self.assertEqual(playlist.call_count, 3)


class Priorites(unittest.TestCase):
    """L'écran de Vadim : l'auditeur classe les couches, l'appli envoie des poids qui font 1 au total."""

    def setUp(self):
        self.base = [mesure(100 + i, kick=0.05 * (i % 12), conjoints=0.05 * (i % 19)) for i in range(20)]
        self.seeds = [mesure(i, kick=0.6, conjoints=0.9) for i in range(3)]
        self.cands = [mesure(10, kick=0.6, conjoints=0.2),   # même batterie, autre basse
                      mesure(11, kick=0.05, conjoints=0.9),  # même basse, autre batterie
                      mesure(12, kick=0.05, conjoints=0.2)]  # loin des deux

    def premier(self, poids):
        return ve.playlist(self.seeds, self.cands, self.base, poids=poids, n_emergents=1)["emergents"][0]

    def test_l_ordre_des_priorites_change_le_choix(self):
        self.assertEqual(self.premier({"rythme": 0.75, "basse": 0.25})["id"], 10)
        self.assertEqual(self.premier({"rythme": 0.25, "basse": 0.75})["id"], 11)

    def test_les_raisons_suivent_l_ordre_choisi(self):
        self.assertTrue(self.premier({"rythme": 0.75, "basse": 0.25})["raisons"][0].startswith(
            "Une batterie qui frappe comme dans tes titres"))
        self.assertTrue(self.premier({"rythme": 0.25, "basse": 0.75})["raisons"][0].startswith(
            "Une basse qui bouge comme la tienne"))
        # une couche hors du classement n'est pas citée pour sa ressemblance ; sans priorités, elle l'est
        self.assertFalse(any(r.startswith("Une basse") for r in self.premier({"rythme": 1})["raisons"]))
        self.assertTrue(any(r.startswith("Une basse") for r in self.premier(None)["raisons"]))

    def test_tout_classer_a_egalite_revient_au_point_zero(self):
        tout = {k: 1 for k in ve.COUCHES}  # toutes les couches dans la même rangée
        self.assertIsNone(ve.priorites(ve.normaliser_poids(tout)))
        self.assertEqual(self.premier(tout), self.premier(None))



class MemoireDeezer(unittest.TestCase):
    """La mémoire des réponses de Deezer : 10 minutes, des copies, et l'oubli de ce qui a expiré."""

    def setUp(self):
        self.appels = []

        def reseau(chemin, url):
            self.appels.append(url)
            return {"data": [{"id": 1}]}

        sv.deezer._memoire.clear()
        self.addCleanup(sv.deezer._memoire.clear)
        patch = mock.patch.object(sv.deezer, "_appel_reseau", reseau)
        patch.start()
        self.addCleanup(patch.stop)

    def test_un_meme_appel_ne_repart_pas_chez_deezer(self):
        sv.deezer.appel("/artist/1/related", limit=20)
        sv.deezer.appel("/artist/1/related", limit=20)
        sv.deezer.appel("/artist/1/related", limit=5)  # d'autres paramètres : un autre appel
        self.assertEqual(len(self.appels), 2)

    def test_la_memoire_rend_une_copie(self):
        sv.deezer.appel("/track/1")["data"].clear()  # l'appelant modifie ce qu'il reçoit…
        self.assertEqual(sv.deezer.appel("/track/1")["data"], [{"id": 1}])  # …sans toucher la mémoire

    def test_au_bout_de_dix_minutes_on_redemande(self):
        with mock.patch.object(sv.deezer.time, "monotonic", return_value=1000.0):
            sv.deezer.appel("/track/1")
        with mock.patch.object(sv.deezer.time, "monotonic", return_value=1000.0 + sv.deezer.MEMOIRE_S - 1):
            sv.deezer.appel("/track/1")
        with mock.patch.object(sv.deezer.time, "monotonic", return_value=1000.0 + sv.deezer.MEMOIRE_S + 1):
            sv.deezer.appel("/track/1")
        self.assertEqual(len(self.appels), 2)

    def test_ce_qui_a_expire_est_oublie(self):
        with mock.patch.object(sv.deezer.time, "monotonic", return_value=0.0):
            for i in range(sv.deezer.MEMOIRE_TAILLE + 1):
                sv.deezer.appel(f"/track/{i}")
        self.assertEqual(len(sv.deezer._memoire), sv.deezer.MEMOIRE_TAILLE + 1)  # rien n'a encore expiré
        with mock.patch.object(sv.deezer.time, "monotonic", return_value=sv.deezer.MEMOIRE_S + 1.0):
            sv.deezer.appel("/track/nouveau")
        self.assertEqual(list(sv.deezer._memoire), [sv.deezer.BASE + "/track/nouveau"])



class NombreDEmergents(unittest.TestCase):
    """n_emergents (idée de Maxence) : 2 par défaut, borné de 1 à 10, et vérifié avant tout appel à Deezer."""

    def test_borne_et_verifie_avant_deezer(self):
        demandes = []

        def playlist(seeds, cands, base, reglages, langue, poids, n_emergents, prioritaires):
            demandes.append(n_emergents)
            return {"veine": [], "profil": {}, "poids": {}, "reglages": [], "aimes": [], "emergents": []}

        with mock.patch.object(sv, "_seeds", lambda ids: []), \
                mock.patch.object(sv, "candidats_emergents", lambda titres: ([], {})), \
                mock.patch.object(sv, "candidats_next", lambda titres: ([], set())), \
                mock.patch.object(sv.cache, "squelettes", lambda titres: {}), \
                mock.patch.object(sv, "base", lambda: []), \
                mock.patch.object(sv.veine, "playlist", playlist):
            for n in (None, 0, 5, 50):
                sv.route_playlist({"seeds": [1]} if n is None else {"seeds": [1], "n_emergents": n})
        self.assertEqual(demandes, [2, 1, 5, 10])
        with mock.patch.object(sv, "_seeds", side_effect=AssertionError("Deezer appelé avant la vérification")):
            for mauvais in ("beaucoup", None, [3]):
                with self.assertRaises((ValueError, TypeError)):
                    sv.route_playlist({"seeds": [1], "n_emergents": mauvais})



class Trio(unittest.TestCase):
    """La Spyglass : parmi les favoris, les 3 qui se ressemblent le plus, de préférence de trois artistes."""

    def setUp(self):
        self.base = [mesure(100 + i, kick=0.05 * (i % 12), conjoints=0.05 * (i % 19)) for i in range(20)]

    def test_les_trois_favoris_les_plus_proches(self):
        proches = [mesure(1, kick=0.6, conjoints=0.9), mesure(2, kick=0.62, conjoints=0.88), mesure(3, kick=0.58, conjoints=0.9)]
        loin = [mesure(4, kick=0.05, conjoints=0.1), mesure(5, kick=0.3, conjoints=0.5)]
        r = ve.trio(loin[:1] + proches + loin[1:], self.base)
        self.assertEqual(sorted(r["ids"]), [1, 2, 3])
        self.assertGreater(r["cohesion"], 0.8)

    def test_trois_artistes_differents_quand_c_est_possible(self):
        memes = [mesure(i, kick=0.6, conjoints=0.9) for i in (1, 2, 3)]
        for s in memes:
            s["artiste"] = {"id": 7, "nom": "Un seul artiste"}
        autres = [mesure(i, kick=0.6 + 0.01 * (i - 10), conjoints=0.9) for i in (11, 12, 13)]
        r = ve.trio(memes + autres, self.base)
        par_id = {s["id"]: s for s in memes + autres}
        self.assertEqual(len({par_id[i]["artiste"]["nom"] for i in r["ids"]}), 3)

    def test_moins_de_trois_titres_refuse(self):
        with self.assertRaises(ValueError):
            ve.trio([mesure(1), mesure(2)], self.base)


class Candidats(unittest.TestCase):
    def test_chaque_trait_a_sa_phrase_anglaise(self):
        self.assertEqual(set(sq.TRAITS_EN), set(sq.TRAITS))

    def test_langue_inconnue_refusee(self):
        self.assertEqual(sv._langue({}), "fr")
        self.assertEqual(sv._langue({"langue": "en"}), "en")
        with self.assertRaises(ValueError):
            sv._langue({"langue": "de"})

    def test_deux_versions_du_meme_morceau_comptent_une_fois(self):
        t = lambda i, titre, nom: {"id": i, "title": titre, "artist": {"id": 1, "name": nom}}
        garde = sv.dedoublonner([t(1, "LES DIAMANTS DE BOKASSA", "Ninho"), t(2, "Les diamants de Bokassa", "NINHO"),
                                 t(3, "Dedans", "L2B")])
        self.assertEqual([x["id"] for x in garde], [1, 3])

    def test_petite_fiche_d_un_artiste_connu_exclue(self):
        seeds = [{"artist": {"id": 1, "name": "Ninho"}}]
        listes = [[{"id": 2, "name": "Guy2Bezbar", "nb_fan": 566907}], [{"id": 3, "name": "Guy2bezbar", "nb_fan": 5000},
                                                                       {"id": 4, "name": "Fallon", "nb_fan": 5108}]]
        self.assertEqual([a["id"] for a in sv.choisir_artistes(listes, seeds)], [4])
        self.assertEqual([a["id"] for a in sv.choisir_artistes([[{"id": 3, "name": "Guy2bezbar", "nb_fan": 5000}]], seeds,
                                                               celebres={"guy2bezbar"})], [])  # connu par la base

    def test_le_titre_d_un_emergent_est_le_sien_pas_un_featuring(self):
        top = [{"id": 1, "title": "HELLO (feat. JEY BROWNIE & Josman)", "preview": "u", "artist": {"id": 11026886, "name": "Guy2Bezbar"}},
               {"id": 2, "title": "Mon titre", "preview": "", "artist": {"id": 77, "name": "Jey Brownie"}},
               {"id": 3, "title": "Mon autre titre", "preview": "u", "artist": {"id": 77, "name": "Jey Brownie"}}]
        with mock.patch.object(sv.deezer, "top", lambda id_artiste, limite: top):
            self.assertEqual(sv.titre_de({"id": 77, "name": "Jey Brownie"})["id"], 3)  # ni le featuring, ni le titre sans extrait
            self.assertIsNone(sv.titre_de({"id": 5, "name": "Personne"}))

    def test_homonyme_celebre_cherche_sur_deezer(self):
        recherche = {"Guy2bezbar": [{"id": 2, "name": "Guy2Bezbar", "nb_fan": 566907}],
                     "Fallon": [{"id": 4, "name": "Fallon", "nb_fan": 5108}, {"id": 9, "name": "Jimmy Fallon", "nb_fan": 900000}]}
        with mock.patch.object(sv.deezer, "appel", lambda chemin, q, limit: {"data": recherche[q]}), \
             mock.patch.object(sv.donnees, "noter_artistes", lambda artistes: None):
            gardes = sv.sans_homonyme_celebre([{"id": 3, "name": "Guy2bezbar", "nb_fan": 18461},
                                               {"id": 4, "name": "Fallon", "nb_fan": 5108}])
        self.assertEqual([a["id"] for a in gardes], [4])  # « Jimmy Fallon » n'est pas un homonyme de « Fallon »

    def test_meme_nom_autre_fiche_exclu(self):
        seeds = [{"artist": {"id": 8673550, "name": "Vacra"}}]
        listes = [[{"id": 999, "name": "VACRA", "nb_fan": 5457}, {"id": 1, "name": "Émergent", "nb_fan": 900}],
                  [{"id": 2, "name": "émergent ", "nb_fan": 800}, {"id": 3, "name": "Star", "nb_fan": 10 ** 7}]]
        # VACRA : même nom qu'un artiste de l'auditeur. « émergent » et « Émergent » : un seul gardé, le premier vu
        # en lisant les listes chacun son tour (le n° 2, au rang 0 de la 2e liste). Star : trop connue.
        self.assertEqual([a["id"] for a in sv.choisir_artistes(listes, seeds)], [2])


class SelectionPreparee(unittest.TestCase):
    """La sélection « next » : analysée une fois, classée à chaque playlist, prioritaire à ressemblance proche."""

    def setUp(self):
        import tempfile
        self.dossier = tempfile.TemporaryDirectory()
        self.avant = sv.donnees.DOSSIER
        sv.donnees.DOSSIER = Path(self.dossier.name)

    def tearDown(self):
        sv.donnees.DOSSIER = self.avant
        self.dossier.cleanup()

    def test_priorite_a_ressemblance_proche_seulement(self):
        base = [faux(100 + i, [], tempo=70 + 4 * i) for i in range(20)]
        seeds = [faux(i, [], tempo=100) for i in range(3)]
        proche, presque, loin = faux(10, [], tempo=100), faux(11, [], tempo=103), faux(12, [], tempo=150)
        premier = lambda cands, prio: ve.playlist(seeds, cands, base, n_emergents=1, prioritaires=prio)["emergents"][0]
        self.assertEqual(premier([proche, presque], ())["id"], 10)
        self.assertEqual(premier([proche, presque], {11})["id"], 11)  # préparé et presque aussi proche : il passe devant
        self.assertEqual(premier([proche, presque], {11})["score"], premier([presque], ())["score"])  # le score ne ment pas
        self.assertEqual(premier([proche, loin], {12})["id"], 10)  # préparé mais loin : la ressemblance garde la main

    def test_composer_classe_les_titres_prepares_d_emergents(self):
        for i in (1, 2, 3, 10, 11, 12):
            sv.donnees.enregistrer(sq.deriver(brut(i)))
        sv.donnees.enregistrer(sq.deriver({**brut(13), "artiste": {"id": 113, "nom": "ARTISTE 1"}}))
        sv.donnees.definir_liste("base", [1, 2, 3, 10])
        sv.donnees.definir_liste("next", [1, 10, 11, 12, 13])
        # 10 : émergent. 11 : trop connu. 12 : fans inconnus. 13 : un artiste de l'auditeur sous une autre fiche. 1 : un de ses titres.
        sv.donnees.noter_artistes([{"id": 110, "name": "artiste 10", "nb_fan": 900}, {"id": 111, "name": "artiste 11", "nb_fan": 10 ** 6},
                                   {"id": 113, "name": "ARTISTE 1", "nb_fan": 500}])
        titres = [{"id": i, "title": f"titre {i}", "preview": "u", "artist": {"id": 100 + i, "name": f"artiste {i}"}} for i in (1, 2, 3)]
        prepares, ids_next = sv.candidats_next(titres)
        self.assertEqual([s["id"] for s in prepares], [10])
        self.assertEqual(ids_next, {1, 10, 11, 12, 13})
        frais = lambda i: {"id": i, "title": "titre 10", "preview": "lien frais", "artist": {"id": 110, "name": "artiste 10"}}
        with mock.patch.object(sv, "candidats_emergents", lambda titres: ([], {})), \
                mock.patch.object(sv.cache, "squelettes", lambda titres: {t["id"]: sv.donnees.lire(t["id"]) for t in titres}), \
                mock.patch.object(sv.deezer, "titre", frais):
            r = sv.composer(titres, {}, 2, "fr", 0.0)
        emergents = [t for t in r["tracks"] if t["emerging"]]
        self.assertEqual([(t["id"], t["preview"], t["artist"]["nb_fan"]) for t in emergents], [(10, "lien frais", 900)])
        self.assertEqual(r["candidats_prepares"], 1)

    def test_preparer_analyse_page_par_page_et_note_les_fans(self):
        t = lambda i, extrait="u": {"id": i, "title": f"titre {i}", "preview": extrait, "artist": {"id": 100 + i, "name": f"artiste {i}"}}
        reponses = {0: {"data": [t(20), t(21, "")], "next": "…"}, 100: {"data": [t(22), t(20)]}}

        def appel(chemin, **params):
            return reponses[params["index"]] if "playlist" in chemin else {"id": int(chemin.rsplit("/", 1)[1]), "name": "x", "nb_fan": 42}

        with mock.patch.object(sv.deezer, "appel", appel), \
                mock.patch.object(sv.cache, "squelettes", lambda titres: [sv.donnees.enregistrer(sq.deriver(brut(x["id"]))) for x in titres]):
            self.assertEqual(sv.construire_next([7]), 2)  # 21 n'a pas d'extrait, 20 revient deux fois
        self.assertEqual(sv.donnees.fans(), {120: 42, 122: 42})


if __name__ == "__main__":
    unittest.main()
