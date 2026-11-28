"""Tests du jeu de données SQLite, dans un dossier jetable : python -m unittest discover -s tests"""
import json
import tempfile
import unittest
from pathlib import Path

from keymotion import donnees
from keymotion import squelette as sq


def brut(id_, descentes=1, bpm=120.0):
    """Des mesures brutes comme celles que l'analyse range : de quoi tout recalculer."""
    return {"version": sq.VERSION, "duree": 30.0, "melodie": None,
            "accords": [["C:maj", 0, 2], ["G:maj", 2, 4], ["A:min", 4, 6], ["F:maj", 6, 8]],
            "tempo": {"bpm": bpm, "ressenti": bpm, "nb_temps": 60},
            "basse": {"notes": ["do"], "descentes": descentes, "montees": 0, "conjoints": 0.5, "sauts": 0.1,
                      "chromatisme": 0.1, "nb_intervalles": 20},
            "rythme": {"kick": 0.3, "caisse": 0.2, "charleston": 0.4, "contretemps": 0.3, "air": 0.5},
            "id": id_, "titre": f"titre {id_}", "artiste": {"id": 100 + id_, "nom": f"artiste {id_}"}}


class JeuDeDonnees(unittest.TestCase):
    def setUp(self):
        self.dossier = tempfile.TemporaryDirectory()
        self.avant = donnees.DOSSIER
        donnees.DOSSIER = Path(self.dossier.name)

    def tearDown(self):
        donnees.DOSSIER = self.avant
        self.dossier.cleanup()

    def test_aller_retour(self):
        donnees.enregistrer(sq.deriver(brut(1)))
        s = donnees.lire(1)
        self.assertEqual(s["titre"], "titre 1")
        self.assertIn("basse_descend", s["traits"])
        self.assertIn("boucle_pop", s["traits"])
        with donnees.connexion() as c:
            ligne = c.execute("SELECT tonalite, bpm, basse_descentes, suites FROM morceaux WHERE id = 1").fetchone()
        self.assertEqual(tuple(ligne), ("do majeur", 120.0, 1, "boucle_pop"))
        self.assertIsNone(donnees.lire(2))  # jamais mesuré : None, pas un squelette vide

    def test_recalculer_remet_les_colonnes_aux_regles_du_moment(self):
        donnees.enregistrer(sq.deriver(brut(1, bpm=136.0)))
        with donnees.connexion() as c:
            c.execute("UPDATE morceaux SET tempo_ressenti = 1 WHERE id = 1")
            c.execute("DELETE FROM traits WHERE morceau_id = 1")
        self.assertEqual(donnees.recalculer(), 1)
        with donnees.connexion() as c:
            self.assertEqual(c.execute("SELECT tempo_ressenti FROM morceaux WHERE id = 1").fetchone()[0], 68.0)
            self.assertGreater(c.execute("SELECT COUNT(*) FROM traits WHERE morceau_id = 1").fetchone()[0], 0)

    def test_morceaux_avec_un_trait_et_filtre_des_emergents(self):
        donnees.enregistrer(sq.deriver(brut(1)))
        donnees.enregistrer(sq.deriver(brut(2)))
        donnees.enregistrer(sq.deriver(brut(3, descentes=0)))
        donnees.noter_artistes([{"id": 101, "name": "artiste 1", "nb_fan": 5000},
                                {"id": 102, "name": "artiste 2", "nb_fan": 2_000_000}])
        self.assertEqual({m["id"] for m in donnees.morceaux_avec("basse_descend")}, {1, 2})
        self.assertEqual([m["id"] for m in donnees.morceaux_avec("basse_descend", fans_max=100_000)], [1])

    def test_liste_de_base(self):
        for i in (1, 2):
            donnees.enregistrer(sq.deriver(brut(i)))
        donnees.definir_liste("base", [1, 2, 99])  # 99 : pas mesuré, donc absent de la liste relue
        self.assertEqual(sorted(s["id"] for s in donnees.liste("base")), [1, 2])

    def test_retours_du_test_d_ecoute(self):
        donnees.ajouter_retour("personne 1", "basse_descend", 10, 20, 10)
        donnees.ajouter_retour("personne 1", "basse_descend", 11, 21, 21)
        donnees.ajouter_retour("personne 2", "basse_descend", 12, 22, None)
        self.assertEqual(donnees.bilan_retours(), {"essais": 3, "avec": 1, "sans": 1, "aucun": 1, "personnes": 2})
        with self.assertRaises(ValueError):  # garder un titre qui n'était pas dans la paire
            donnees.ajouter_retour("personne 3", "basse_descend", 13, 23, 99)
        self.assertEqual(donnees.bilan_retours()["essais"], 3)

    def test_un_retour_garde_les_favoris_et_les_ressemblances(self):
        sims = {"avec": {"basse": 0.9, "tempo": 0.8}, "sans": {"basse": 0.3, "tempo": 0.8}}
        donnees.ajouter_retour("P1", "couche:basse", 10, 20, 10, seeds=[1, 2, 3], similarites=sims)
        with donnees.connexion() as c:
            ligne = c.execute("SELECT seeds, similarites FROM retours").fetchone()
        self.assertEqual((json.loads(ligne["seeds"]), json.loads(ligne["similarites"])), ([1, 2, 3], sims))

    def test_import_des_fichiers_json_de_la_premiere_version(self):
        ancien = sq.deriver(brut(5))
        ancien["harmonie"] = {"accords": ancien.pop("accords")}  # la v1 rangeait les accords dans harmonie
        Path(self.dossier.name, "5.json").write_text(json.dumps(ancien))
        Path(self.dossier.name, "base.json").write_text(json.dumps([5]))
        self.assertEqual(donnees.importer_json(), 1)
        self.assertIn("boucle_pop", donnees.lire(5)["traits"])
        self.assertEqual([s["id"] for s in donnees.liste("base")], [5])


if __name__ == "__main__":
    unittest.main()
