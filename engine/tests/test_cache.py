"""La file d'analyse, sans audio : une analyse demandée deux fois n'est faite qu'une fois, et la demande la plus récente passe devant."""
import threading
import time
import unittest
from concurrent.futures import ThreadPoolExecutor
from unittest import mock

from keymotion import cache, serveur


class FileDAnalyse(unittest.TestCase):
    def setUp(self):
        # Un verrou neuf : les fils d'un test précédent restent endormis sur l'ancien.
        cache._pool, cache._verrou, cache._file[:], cache._attente, cache._en_cours = None, threading.Condition(), [], {}, {}
        self.ordre, self.enregistres, self.libre = [], [], threading.Event()

        def analyser(t):
            self.ordre.append(t["id"])
            self.libre.wait(5)  # le premier titre occupe le seul processus pendant qu'on remplit la file
            if t["id"] == 99:
                raise OSError("extrait introuvable")
            return {"id": t["id"]}

        for p in (mock.patch.object(cache, "ProcessPoolExecutor", ThreadPoolExecutor),
                  mock.patch.object(cache, "PROCESSUS", 1),
                  mock.patch.object(cache, "_analyser_titre", analyser),
                  mock.patch.object(cache, "lire", lambda i: None),
                  mock.patch.object(cache.donnees, "enregistrer", self.enregistres.append)):
            p.start()
            self.addCleanup(p.stop)

    def test_plus_recent_d_abord_et_une_seule_fois(self):
        t = {i: {"id": i} for i in (1, 2, 3, 4)}
        premier = cache.lancer([t[1]])
        while not self.ordre:  # le titre 1 a commencé : les suivants attendent dans la file
            time.sleep(0.01)
        ancien = cache.lancer([t[2], t[3]])
        quatre = cache.lancer([t[4]])
        recent = cache.lancer([t[2], t[1]])  # 2 remonte devant 4 ; 1, en cours, n'est pas relancé
        self.assertIs(recent[2], ancien[2])
        self.assertIs(recent[1], premier[1])
        self.libre.set()
        for f in (*premier.values(), *ancien.values(), *quatre.values()):
            f.result(5)
        self.assertEqual(self.ordre, [1, 2, 4, 3])
        self.assertEqual(sorted(s["id"] for s in self.enregistres), [1, 2, 3, 4])

    def test_une_erreur_ne_s_enregistre_pas(self):
        self.libre.set()
        self.assertIn("erreur", cache.squelettes([{"id": 99}])[99])
        self.assertEqual(self.enregistres, [])


class MemeDemande(unittest.TestCase):
    def setUp(self):
        serveur._playlists.clear()

    def test_calculee_une_fois_meme_pendant_le_calcul(self):
        appels, libre = [], threading.Event()

        def calculer(corps):
            appels.append(corps)
            libre.wait(5)
            return {"tracks": [{"id": 1, "emerging": True}]}

        with mock.patch.object(serveur, "calculer_playlist", calculer):
            avance = threading.Thread(target=serveur.route_playlist, args=({"seeds": [1, 2]},))
            avance.start()  # l'appli prépare le mix dès le choix des titres
            while not appels:
                time.sleep(0.01)
            threading.Timer(0.05, libre.set).start()
            self.assertEqual(serveur.route_playlist({"seeds": [1, 2]}), {"tracks": [{"id": 1, "emerging": True}]})
            avance.join()
            serveur.route_playlist({"seeds": [1, 2]})  # déjà fini, réutilise le résultat
            serveur.route_playlist({"seeds": [1, 2, 3]})
        self.assertEqual(appels, [{"seeds": [1, 2]}, {"seeds": [1, 2, 3]}])

    def test_une_erreur_ne_se_garde_pas(self):
        with mock.patch.object(serveur, "calculer_playlist", mock.Mock(side_effect=[ValueError("non"), {"tracks": []}])):
            with self.assertRaises(ValueError):
                serveur.route_playlist({"seeds": []})
            self.assertEqual(serveur.route_playlist({"seeds": []}), {"tracks": []})

    def test_ne_garde_pas_un_mix_sans_candidats(self):
        premier = {"tracks": [{"id": 1, "emerging": False}]}
        suivant = {"tracks": [*premier["tracks"], {"id": 2, "emerging": True}]}
        demande = {"seeds": [1]}
        with mock.patch.object(serveur, "calculer_playlist", side_effect=[premier, suivant]):
            self.assertEqual(serveur.route_playlist(demande), premier)
            self.assertEqual(serveur.route_playlist(demande), suivant)
            self.assertEqual(serveur.route_playlist(demande), suivant)
