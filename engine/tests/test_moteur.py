"""Tests de la logique du moteur, sans audio : python -m unittest discover -s tests"""
import unittest

from keymotion import squelette as sq
from keymotion import serveur as sv
from keymotion import veine as ve


def boucle(*labs, duree=2.0):
    return [[lab, i * duree, (i + 1) * duree] for i, lab in enumerate(labs)]


def faux(id_, traits, tempo=100.0, air=0.4, couches=("basse", "harmonie", "rythme", "tempo", "gamme")):
    """Un squelette minimal : seules les couches citées sont mesurées."""
    s = {"id": id_, "titre": f"titre {id_}", "artiste": {"id": id_, "nom": f"artiste {id_}"}, "traits": traits}
    for c in ("basse", "harmonie", "rythme", "tempo", "gamme", "melodie"):
        s[c] = None
    for c in couches:
        s[c] = {"ressenti": tempo} if c == "tempo" else {"air": air, "contretemps": 0.3} if c == "rythme" else {}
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

    def test_tempo_ressenti(self):
        self.assertEqual(sq.decrire_tempo([i * 60 / 136 for i in range(20)])["ressenti"], 68.0)
        self.assertEqual(sq.decrire_tempo([i * 60 / 120 for i in range(20)])["ressenti"], 120.0)

    def test_boucle_pop_ecrite_en_mineur(self):
        # la m, fa, do, sol, la m : la tonalité sort en la mineur (i bVI bIII bVII i), c'est pourtant la boucle pop
        h = sq.decrire_harmonie(boucle("A:min", "F:maj", "C:maj", "G:maj", "A:min"), ibi=0.5)
        self.assertEqual(h["tonalite"]["mode"], "mineur")
        self.assertIn("boucle_pop", h["suites"])

    def test_pas_de_trait_rapide(self):
        f = {"basse": None, "harmonie": None, "gamme": None, "rythme": None, "tempo": {"bpm": 200.0, "ressenti": 100.0}}
        self.assertNotIn("rapide", sq.traits(f))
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
        base = [faux(100 + i, []) for i in range(20)]
        traits = [["basse_descend"], ["aere", "dense"], ["basse_descend", "aere", "dense"],
                  ["basse_descend", "aere", "dense"], ["aere", "dense"]]
        seeds = [faux(i, t) for i, t in enumerate(traits)]
        r = ve.playlist(seeds, [faux(10, ["basse_descend"])], base)
        self.assertNotIn(0, r["aimes"])  # le titre 0 a la basse qui descend, mais il porte moins la veine
        cite = r["emergents"][0]["raisons"][0]
        self.assertIn("La basse descend", cite)
        self.assertIn("« titre 2 »", cite)  # avant le correctif : « titre 0 », absent de la playlist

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



def mesure(id_, kick=0.2, caisse=0.1, charleston=0.5, conjoints=0.6, tempo=100.0, mode="majeur"):
    """Un squelette avec des mesures chiffrées, pour les priorités."""
    s = faux(id_, [], tempo=tempo)
    s["rythme"] = {"kick": kick, "caisse": caisse, "charleston": charleston, "contretemps": 0.3, "air": 0.4}
    s["basse"] = {"conjoints": conjoints, "sauts": 0.1, "chromatisme": 0.1}
    s["gamme"] = {"mode": mode}
    return s


class Priorites(unittest.TestCase):
    def test_lire_poids_normalise_et_refuse(self):
        self.assertEqual(ve.lire_poids({"rythme": 3, "basse": 1}), {"rythme": 0.75, "basse": 0.25})
        self.assertIsNone(ve.lire_poids({}))
        self.assertIsNone(ve.lire_poids({"rythme": 0}))
        self.assertEqual(ve.lire_poids({"rythme": 1, "basse": 0}), {"rythme": 1.0})  # c_i = 0 : la couche ne compte pas
        with self.assertRaises(ValueError):
            ve.lire_poids({"timbre": 1})
        with self.assertRaises(ValueError):
            ve.lire_poids({"rythme": -1})

    def test_l_ordre_des_priorites_change_le_choix(self):
        base = [faux(100 + i, []) for i in range(20)]
        seeds = [mesure(i, kick=0.6, conjoints=0.9) for i in range(3)]
        meme_batterie = mesure(10, kick=0.6, conjoints=0.2)   # même batterie, autre basse
        meme_basse = mesure(11, kick=0.05, conjoints=0.9)     # même basse, autre batterie
        loin = mesure(12, kick=0.05, conjoints=0.2)
        cands = [meme_batterie, meme_basse, loin]
        rythme_d_abord = ve.playlist(seeds, cands, base, poids={"rythme": 0.75, "basse": 0.25}, n_emergents=1)
        basse_d_abord = ve.playlist(seeds, cands, base, poids={"rythme": 0.25, "basse": 0.75}, n_emergents=1)
        self.assertEqual(rythme_d_abord["emergents"][0]["id"], 10)
        self.assertEqual(basse_d_abord["emergents"][0]["id"], 11)
        self.assertIn("Une batterie qui frappe aux mêmes endroits", rythme_d_abord["emergents"][0]["raisons"][0])

    def test_couche_non_mesuree_reste_neutre(self):
        seeds = [mesure(i) for i in range(3)]
        sans_rythme = mesure(10)
        sans_rythme["rythme"] = None
        sim = ve.similarites(sans_rythme, seeds, [], ve.profil(seeds))
        self.assertIsNone(sim["rythme"])
        self.assertEqual(ve.score_pondere(sim, {"rythme": 1.0}), ve.NEUTRE)  # ni pénalisé, ni favorisé

    def test_sans_poids_rien_ne_change(self):
        base = [faux(100 + i, ["basse_descend"] if i < 2 else []) for i in range(20)]
        seeds = [faux(i, ["basse_descend"]) for i in range(3)]
        cands = [faux(10, []), faux(11, ["basse_descend"])]
        r = ve.playlist(seeds, cands, base)
        self.assertEqual(r["emergents"][0]["id"], 11)
        self.assertIsNone(r["poids"])


class Candidats(unittest.TestCase):
    def test_deux_versions_du_meme_morceau_comptent_une_fois(self):
        t = lambda i, titre, nom: {"id": i, "title": titre, "artist": {"id": 1, "name": nom}}
        garde = sv.dedoublonner([t(1, "LES DIAMANTS DE BOKASSA", "Ninho"), t(2, "Les diamants de Bokassa", "NINHO"),
                                 t(3, "Dedans", "L2B")])
        self.assertEqual([x["id"] for x in garde], [1, 3])

    def test_meme_nom_autre_fiche_exclu(self):
        seeds = [{"artist": {"id": 8673550, "name": "Vacra"}}]
        listes = [[{"id": 999, "name": "VACRA", "nb_fan": 5457}, {"id": 1, "name": "Émergent", "nb_fan": 900}],
                  [{"id": 2, "name": "émergent ", "nb_fan": 800}, {"id": 3, "name": "Star", "nb_fan": 10 ** 7}]]
        # VACRA : même nom qu'un artiste de l'auditeur. « émergent » et « Émergent » : un seul gardé, le premier vu
        # en lisant les listes chacun son tour (le n° 2, au rang 0 de la 2e liste). Star : trop connue.
        self.assertEqual([a["id"] for a in sv.choisir_artistes(listes, seeds)], [2])


if __name__ == "__main__":
    unittest.main()
