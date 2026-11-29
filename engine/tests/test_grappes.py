"""Tests des veines d'un auditeur (grappes.py), sans audio ni réseau : python -m unittest discover -s tests"""
import random
import unittest
from concurrent.futures import Future
from unittest import mock

from keymotion import grappes as gr
from keymotion import serveur as sv



def mesure(id_, kick=0.2, conjoints=0.6):
    """Un squelette minimal, batterie et basse chiffrées (comme dans test_moteur.py), les autres couches vides."""
    s = {"id": id_, "titre": f"titre {id_}", "artiste": {"id": id_, "nom": f"artiste {id_}"}, "traits": [],
         "melodie": None, "harmonie": {}, "gamme": {}, "tempo": {"bpm": 100.0}}
    s["rythme"] = {"kick": kick, "caisse": 0.1, "charleston": 0.5, "contretemps": 0.3, "air": 0.4}
    s["basse"] = {"descentes": 0, "montees": 0, "conjoints": conjoints, "sauts": 0.1, "chromatisme": 0.1}
    return s


def famille(debut, kick, conjoints, n=4):
    """n titres au squelette presque identique (batterie et basse), chacun d'un artiste différent."""
    return [mesure(debut + i, kick=kick + 0.01 * i, conjoints=conjoints) for i in range(n)]


class Veines(unittest.TestCase):
    def setUp(self):
        self.base = [mesure(100 + i, kick=0.05 * (i % 12), conjoints=0.05 * (i % 19)) for i in range(20)]
        self.a = famille(1, kick=0.6, conjoints=0.9)      # batterie chargée, basse qui marche
        self.b = famille(10, kick=0.05, conjoints=0.1)    # presque pas de kick, basse qui saute
        self.seul = mesure(50, kick=0.3, conjoints=0.5)   # entre les deux, proche d'aucune

    def test_deux_familles_et_un_titre_isole(self):
        r = gr.grappes(self.a + [self.seul] + self.b, self.base)
        self.assertEqual([sorted(v["ids"]) for v in r["veines"]], [[1, 2, 3, 4], [10, 11, 12, 13]])
        self.assertEqual(r["isoles"], [50])

    def test_le_meme_resultat_quel_que_soit_l_ordre(self):
        titres = self.a + [self.seul] + self.b
        r1 = gr.grappes(titres, self.base)
        r2 = gr.grappes(list(reversed(titres)), self.base)
        self.assertEqual(sorted(sorted(v["ids"]) for v in r1["veines"]), sorted(sorted(v["ids"]) for v in r2["veines"]))

    def test_le_trio_vient_de_la_veine_et_d_artistes_differents(self):
        r = gr.grappes(self.a + self.b, self.base)
        for v in r["veines"]:
            self.assertEqual(len(v["trio"]["ids"]), 3)
            self.assertTrue(set(v["trio"]["ids"]) <= set(v["ids"]))
        par_id = {s["id"]: s for s in self.a + self.b}
        for s in self.a:
            s["artiste"] = {"id": 7, "nom": "Le même"} if s["id"] in (1, 2) else s["artiste"]
        trio = gr.grappes(self.a + self.b, self.base)["veines"][0]["trio"]["ids"]
        self.assertEqual(len({par_id[i]["artiste"]["nom"] for i in trio}), 3)

    def test_des_favoris_tous_semblables_font_une_seule_veine(self):
        r = gr.grappes(famille(1, kick=0.6, conjoints=0.9, n=7), self.base)
        self.assertEqual(len(r["veines"]), 1)
        self.assertEqual(r["veines"][0]["taille"], 7)

    def test_une_famille_de_moins_de_3_titres_reste_isolee(self):
        r = gr.grappes(self.a + famille(10, kick=0.05, conjoints=0.1, n=2), self.base, seuil=0.95)
        self.assertEqual([v["taille"] for v in r["veines"]], [4])
        self.assertEqual(sorted(r["isoles"]), [10, 11])

    def test_un_seuil_fixe_l_emporte(self):
        tout = gr.grappes(self.a + self.b, self.base, seuil=0.0)
        self.assertEqual([v["taille"] for v in tout["veines"]], [8])
        self.assertEqual(tout["seuil"], 0.0)

    def test_la_veine_porte_le_nom_de_ses_traits_communs(self):
        for s in self.a:
            s["traits"] = ["basse_descend"]
        r = gr.grappes(self.a + self.b, self.base)
        nommee = next(v for v in r["veines"] if 1 in v["ids"])
        self.assertTrue(nommee["nom"])
        self.assertIn("basse_descend", [t["trait"] for t in nommee["traits"]])

    def test_moins_de_trois_titres_refuse(self):
        with self.assertRaises(ValueError):
            gr.grappes(self.a[:2], self.base)

    def test_les_grandes_veines_sont_tirees_plus_souvent(self):
        veines = [{"nom": "grande", "taille": 9}, {"nom": "petite", "taille": 3}]
        tirage = random.Random(4)
        noms = [gr.tirer(veines, tirage)["nom"] for _ in range(1200)]
        self.assertAlmostEqual(noms.count("grande") / len(noms), 0.75, delta=0.05)
        with self.assertRaises(ValueError):
            gr.tirer([])


class RouteGrappes(unittest.TestCase):
    def setUp(self):
        self.base = [mesure(100 + i, kick=0.05 * (i % 12), conjoints=0.05 * (i % 19)) for i in range(20)]
        self.titres = famille(1, kick=0.6, conjoints=0.9) + famille(10, kick=0.05, conjoints=0.1)

    def _route(self, corps):
        deezer = [{"id": s["id"], "title": f"titre {s['id']}", "artist": {"name": f"artiste {s['id']}"}, "preview": "x"}
                  for s in self.titres]
        with mock.patch.object(sv, "_seeds", lambda ids: deezer), \
                mock.patch.object(sv.cache, "squelettes", lambda titres: {s["id"]: s for s in self.titres}), \
                mock.patch.object(sv, "base", lambda: self.base):
            return sv.route_grappes(corps)

    def test_les_veines_avec_leurs_titres(self):
        r = self._route({"ids": [s["id"] for s in self.titres]})
        self.assertEqual(len(r["veines"]), 2)
        self.assertEqual(r["analyses"], 8)
        self.assertIn("titre 1 · artiste 1", r["veines"][0]["titres"] + r["veines"][1]["titres"])
        self.assertEqual(len(r["veines"][0]["trio"]["titres"]), 3)

    def test_seuil_invalide_refuse(self):
        for mauvais in (2, -0.1, "haut", True):
            with self.assertRaises(ValueError):
                self._route({"ids": [1], "seuil": mauvais})


def fini(resultat):
    """Un calcul déjà terminé, comme ceux que rend cache.lancer pour un titre déjà analysé."""
    f = Future()
    f.set_result(resultat)
    return f


class Spyglass(unittest.TestCase):
    """La Spyglass creuse une veine des favoris : tirée au sort, ou celle que l'appli demande."""

    def setUp(self):
        self.base = [mesure(100 + i, kick=0.05 * (i % 12), conjoints=0.05 * (i % 19)) for i in range(20)]
        self.titres = famille(1, kick=0.6, conjoints=0.9) + famille(10, kick=0.05, conjoints=0.1)

    def _fouiller(self, corps):
        par_id = {s["id"]: s for s in self.titres}
        deezer = {s["id"]: {"id": s["id"], "title": f"titre {s['id']}", "artist": {"id": s["id"], "name": f"artiste {s['id']}"},
                            "preview": "x"} for s in self.titres}
        trios = []
        fouille = {}
        with mock.patch.object(sv.compte, "favoris", lambda id_session, n: {"ids": list(par_id), "total": len(par_id)}), \
                mock.patch.object(sv.deezer, "titre", lambda i: deezer[i]), \
                mock.patch.object(sv.cache, "lancer", lambda titres: {t["id"]: fini(par_id[t["id"]]) for t in titres}), \
                mock.patch.object(sv, "base", lambda: self.base), \
                mock.patch.object(sv, "composer", lambda titres, c, n, l, d, budget=None, aimes=None: trios.append([t["id"] for t in titres]) or {"tracks": []}):
            sv._longue_vue(fouille, "session", corps, 5, "fr")
        self.assertEqual(fouille.get("etape"), "fini", fouille.get("erreur"))
        return fouille, trios[0]

    def test_la_veine_demandee_donne_son_trio(self):
        fouille, trio = self._fouiller({"veine": 1})
        veines = fouille["resultat"]["veines"]
        self.assertEqual(len(veines), 2)
        self.assertTrue(set(trio) <= set(veines[1]["ids"]))
        self.assertEqual(fouille["resultat"]["trio"]["numero"], 1)

    def test_sans_choix_une_veine_tiree_au_sort(self):
        vus = {frozenset(self._fouiller({})[1]) <= frozenset(range(1, 5)) for _ in range(30)}
        self.assertEqual(vus, {True, False})  # les deux veines finissent par sortir

if __name__ == "__main__":
    unittest.main()
