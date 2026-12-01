"""Tests de la connexion Deezer de la Spyglass, sans réseau : python -m unittest discover -s tests"""
import os
import time
import unittest
import urllib.parse
from unittest import mock

from keymotion import compte


class Connexion(unittest.TestCase):
    def setUp(self):
        compte._sessions.clear()
        env = mock.patch.dict(os.environ, {"DEEZER_CLIENT_ID": "appli-test"})
        env.start()
        self.addCleanup(env.stop)
        self.addCleanup(compte._sessions.clear)
        self.envois = []

    def poster(self, *reponses):
        """Remplace l'appel réseau : chaque envoi est noté, et reçoit la réponse suivante."""
        file = list(reponses)

        def faux(url, corps, jeton=None):
            self.envois.append((url, corps, jeton))
            return file.pop(0)

        p = mock.patch.object(compte, "_poster", faux)
        p.start()
        self.addCleanup(p.stop)

    def connecter(self):
        id_, adresse = compte.url_connexion("")
        etat = urllib.parse.parse_qs(urllib.parse.urlsplit(adresse).query)["state"][0]
        compte.rappel(id_, "code-1", etat)
        return id_

    def test_defi_pkce_de_la_rfc_7636(self):
        self.assertEqual(compte.defi("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"), "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM")

    def test_adresse_de_connexion(self):
        id_, adresse = compte.url_connexion("")
        q = urllib.parse.parse_qs(urllib.parse.urlsplit(adresse).query)
        self.assertTrue(adresse.startswith(compte.AUTORISATION + "?"))
        self.assertEqual((q["client_id"], q["scope"], q["redirect_uri"], q["code_challenge_method"]),
                         (["appli-test"], ["all"], ["http://localhost:3000/callback"], ["S256"]))
        s = compte._sessions[id_]
        self.assertEqual(q["code_challenge"], [compte.defi(s["verificateur"])])
        self.assertEqual(q["state"], [s["etat"]])

    def test_sans_identifiant_d_appli_on_le_dit(self):
        with mock.patch.dict(os.environ, {"DEEZER_CLIENT_ID": ""}):
            self.assertFalse(compte.configure())
            with self.assertRaises(compte.ErreurCompte):
                compte.url_connexion("")

    def test_retour_avec_le_bon_etat_puis_jamais_deux_fois(self):
        self.poster((200, {"access_token": "acces-1", "refresh_token": "renouv-1", "expires_in": 3600}))
        id_, adresse = compte.url_connexion("")
        etat = urllib.parse.parse_qs(urllib.parse.urlsplit(adresse).query)["state"][0]
        verificateur = compte._sessions[id_]["verificateur"]
        compte.rappel(id_, "code-1", etat)
        self.assertTrue(compte.connecte(id_))
        url, corps, _ = self.envois[0]
        self.assertEqual((url, corps["grant_type"], corps["code"], corps["code_verifier"], corps["redirect_uri"]),
                         (compte.JETON, "authorization_code", "code-1", verificateur, compte.RETOUR))
        with self.assertRaises(compte.ErreurCompte):  # un état ne sert qu'une fois
            compte.rappel(id_, "code-1", etat)

    def test_mauvais_etat_refuse_sans_appeler_deezer(self):
        self.poster()
        id_, _ = compte.url_connexion("")
        with self.assertRaises(compte.ErreurCompte):
            compte.rappel(id_, "code-1", "un-autre-etat")
        self.assertEqual(self.envois, [])
        self.assertFalse(compte.connecte(id_))

    def test_le_jeton_expire_est_renouvele(self):
        self.poster((200, {"access_token": "acces-1", "refresh_token": "renouv-1", "expires_in": 3600}),
                    (200, {"access_token": "acces-2", "expires_in": 3600}),
                    (200, {"data": {"me": {"favorites": {"estimatedTracksCount": 0, "rawTracks": []}}}}))
        id_ = self.connecter()
        compte._sessions[id_]["jetons"]["expire"] = time.time() - 1
        compte.favoris(id_)
        self.assertEqual(self.envois[1][1], {"grant_type": "refresh_token", "client_id": "appli-test", "refresh_token": "renouv-1"})
        self.assertEqual(self.envois[2][2], "acces-2")  # Pipe reçoit le nouveau jeton
        self.assertEqual(compte._sessions[id_]["jetons"]["renouvellement"], "renouv-1")  # l'ancien est gardé

    def test_une_reponse_200_avec_des_erreurs_est_une_erreur(self):
        self.poster((200, {"access_token": "acces-1", "expires_in": 3600}), (200, {"data": None, "errors": [{"message": "nope"}]}))
        id_ = self.connecter()
        with self.assertRaises(compte.ErreurCompte):
            compte.favoris(id_)

    def test_un_401_de_pipe_deconnecte(self):
        self.poster((200, {"access_token": "acces-1", "expires_in": 3600}), (401, {}))
        id_ = self.connecter()
        with self.assertRaises(compte.ErreurCompte):
            compte.favoris(id_)
        self.assertFalse(compte.connecte(id_))

    def test_favoris_les_plus_recents_sans_doublon(self):
        bruts = [{"id": "10", "favoritedAt": "2026-01-01T10:00:00Z"}, {"id": "30", "favoritedAt": "2026-11-27T10:00:00Z"},
                 {"id": "20", "favoritedAt": "2026-06-01T10:00:00Z"}, {"id": "30", "favoritedAt": "2026-11-27T10:00:00Z"},
                 {"id": "pas-un-nombre", "favoritedAt": "2026-11-28T10:00:00Z"}, None]
        self.poster((200, {"access_token": "acces-1", "expires_in": 3600}),
                    (200, {"data": {"me": {"favorites": {"estimatedTracksCount": 512, "rawTracks": bruts}}}}))
        id_ = self.connecter()
        self.assertEqual(compte.favoris(id_, n=2), {"ids": [30, 20], "tous": [30, 20, 10], "total": 512})

    def test_creer_la_playlist_dans_le_compte(self):
        self.poster((200, {"access_token": "acces-1", "expires_in": 3600}),
                    (200, {"data": {"createPlaylist": {"playlist": {"id": "16020380143"}}}}),
                    (200, {"data": {"addTracksToPlaylist": {"__typename": "PlaylistAddTracksOutput"}}}))
        id_ = self.connecter()
        r = compte.creer_playlist(id_, "Keymotion", "Ta veine", [3099606, "137"])
        self.assertEqual(r, {"id": "16020380143", "lien": "https://www.deezer.com/playlist/16020380143"})
        creer, ajouter = self.envois[1][1], self.envois[2][1]
        self.assertIn("createPlaylist", creer["query"])
        self.assertEqual(creer["variables"]["input"]["title"], "Keymotion")
        self.assertEqual(ajouter["variables"]["input"], {"playlistId": "16020380143", "trackIds": ["3099606", "137"]})
        self.assertEqual(self.envois[2][2], "acces-1")  # avec le jeton de l'auditeur

    def test_titres_refuses_on_le_dit(self):
        self.poster((200, {"access_token": "acces-1", "expires_in": 3600}),
                    (200, {"data": {"createPlaylist": {"playlist": {"id": "9"}}}}),
                    (200, {"data": {"addTracksToPlaylist": {"__typename": "PlaylistAddTracksError"}}}))
        id_ = self.connecter()
        with self.assertRaisesRegex(compte.ErreurCompte, "9"):
            compte.creer_playlist(id_, "Keymotion", "", [1])

    def test_creer_sans_titre_refuse_sans_appeler_deezer(self):
        self.poster((200, {"access_token": "acces-1", "expires_in": 3600}))
        id_ = self.connecter()
        with self.assertRaises(ValueError):
            compte.creer_playlist(id_, "Keymotion", "", [])
        self.assertEqual(len(self.envois), 1)  # seulement la connexion



class RetourAppli(unittest.TestCase):
    """L'appli mobile revient chez elle après la connexion, avec sa session dans l'adresse."""

    def setUp(self):
        compte._sessions.clear()
        env = mock.patch.dict(os.environ, {"DEEZER_CLIENT_ID": "appli-test"})
        env.start()
        self.addCleanup(env.stop)
        self.addCleanup(compte._sessions.clear)

    def test_adresses_permises(self):
        for a in ("keymotion://explore", "exp://192.168.1.20:8081/--/explore", "http://localhost:8081/explore",
                  "http://127.0.0.1:19006/explore?x=1"):
            self.assertTrue(compte.retour_permis(a), a)
        for a in ("https://ailleurs.example/vol", "http://localhost.example.com/", "javascript:alert(1)", "", None):
            self.assertFalse(compte.retour_permis(a), a)

    def test_adresse_refusee_avant_toute_session(self):
        with self.assertRaises(compte.ErreurCompte):
            compte.url_connexion("", "https://ailleurs.example/vol")
        self.assertEqual(compte._sessions, {})

    def test_le_retour_porte_la_session_une_seule_fois(self):
        id_, _ = compte.url_connexion("", "http://localhost:8081/explore")
        adresse = compte.retour_apres(id_)
        self.assertEqual(urllib.parse.parse_qs(urllib.parse.urlsplit(adresse).query)["session"], [id_])
        self.assertTrue(adresse.startswith("http://localhost:8081/explore?"))
        self.assertIsNone(compte.retour_apres(id_))  # la fois suivante : la page Spyglass habituelle

    def test_sans_retour_la_page_spyglass(self):
        id_, _ = compte.url_connexion("")
        self.assertIsNone(compte.retour_apres(id_))

    def test_retour_https_mobile_et_remise_liee_au_telephone(self):
        redirect = "https://abracadabra.whimbean.com/deezer/callback"
        verifier = "a" * 64
        challenge = compte.defi(verifier)
        with mock.patch.dict(os.environ, {"DEEZER_MOBILE_REDIRECT_URI": redirect}):
            id_, adresse = compte.url_connexion("", compte.RETOUR_MOBILE, challenge)
            query = urllib.parse.parse_qs(urllib.parse.urlsplit(adresse).query)
            self.assertEqual(query["redirect_uri"], [redirect])
            # A configuration change in flight must not alter the URI used in the exchange.
        with mock.patch.object(compte, "_poster", return_value=(200, {"access_token": "test", "expires_in": 3600})) as poster:
            compte.rappel(id_, "deezer-code", query["state"][0])
            self.assertEqual(poster.call_args.args[1]["redirect_uri"], redirect)
        cible = compte.retour_apres(id_)
        self.assertTrue(cible.startswith(compte.RETOUR_MOBILE + "?code="))
        self.assertNotIn(id_, cible)
        code = urllib.parse.parse_qs(urllib.parse.urlsplit(cible).query)["code"][0]
        with self.assertRaises(compte.ErreurCompte):
            compte.session_mobile(code, "b" * 64)
        self.assertEqual(compte.session_mobile(code, verifier), {"session": id_})
        with self.assertRaises(compte.ErreurCompte):
            compte.session_mobile(code, verifier)

    def test_mobile_pas_de_repli_local_ni_de_redirection_arbitraire(self):
        challenge = compte.defi("a" * 64)
        with mock.patch.dict(os.environ, {"DEEZER_MOBILE_REDIRECT_URI": ""}):
            with self.assertRaises(compte.ErreurCompte):
                compte.url_connexion("", compte.RETOUR_MOBILE, challenge)
        with mock.patch.dict(os.environ, {"DEEZER_MOBILE_REDIRECT_URI": "https://example.com/deezer/callback"}):
            with self.assertRaises(compte.ErreurCompte):
                compte.url_connexion("", "keymotion://other", challenge)
            with self.assertRaises(compte.ErreurCompte):
                compte.url_connexion("", compte.RETOUR_MOBILE)
        self.assertEqual(compte._sessions, {})


if __name__ == "__main__":
    unittest.main()


class ConnexionDansLAppli(unittest.TestCase):
    """Le téléphone sans adresse HTTPS : il montre la page de Deezer et rend au moteur le code attrapé au retour."""

    def setUp(self):
        import threading
        from http.server import ThreadingHTTPServer
        from keymotion import serveur as sv
        self.sv = sv
        env = mock.patch.dict(os.environ, {"DEEZER_CLIENT_ID": "appli-test"})
        env.start()
        self.addCleanup(env.stop)
        self.serveur = ThreadingHTTPServer(("127.0.0.1", 0), sv.Api)
        self.addCleanup(self.serveur.server_close)
        threading.Thread(target=self.serveur.serve_forever, daemon=True).start()
        self.addCleanup(self.serveur.shutdown)
        p = mock.patch.object(sv, "prechauffer", lambda id_session: None)
        p.start()
        self.addCleanup(p.stop)

    def _ouvrir(self, chemin, corps=None, session=None):
        import json, urllib.request
        req = urllib.request.Request(f"http://127.0.0.1:{self.serveur.server_port}{chemin}",
                                     data=json.dumps(corps).encode() if corps is not None else None,
                                     headers={"Content-Type": "application/json", **({"X-Keymotion-Session": session} if session else {})},
                                     method="POST" if corps is not None else "GET")
        try:
            with urllib.request.urlopen(req, timeout=5) as r:
                return r.status, json.load(r), r.headers
        except urllib.error.HTTPError as e:
            with e:
                return e.code, json.load(e), e.headers

    def test_le_depart_donne_session_et_adresse_sans_cookie(self):
        import urllib.parse
        statut, d, entetes = self._ouvrir("/compte/connexion-appli")
        self.assertEqual(statut, 200)
        self.assertIsNone(entetes.get("Set-Cookie"))
        q = urllib.parse.parse_qs(urllib.parse.urlsplit(d["url"]).query)
        self.assertEqual(q["redirect_uri"], [compte.RETOUR])
        self.assertEqual(d["retour"], compte.RETOUR)
        self.assertTrue(d["session"] and q["state"][0])

    def test_le_code_attrape_connecte_la_session(self):
        import urllib.parse
        _, d, _ = self._ouvrir("/compte/connexion-appli")
        etat = urllib.parse.parse_qs(urllib.parse.urlsplit(d["url"]).query)["state"][0]
        with mock.patch.object(compte, "_poster", return_value=(200, {"access_token": "test", "expires_in": 3600})) as poster:
            statut, r, _ = self._ouvrir("/compte/rappel-appli", {"code": "c", "etat": etat}, d["session"])
        self.assertEqual((statut, r), (200, {"connecte": True}))
        self.assertTrue(compte.connecte(d["session"]))
        self.assertEqual(poster.call_args[0][1]["redirect_uri"], compte.RETOUR)

    def test_un_mauvais_etat_est_refuse_sans_appeler_deezer(self):
        _, d, _ = self._ouvrir("/compte/connexion-appli")
        with mock.patch.object(compte, "_poster") as poster:
            statut, r, _ = self._ouvrir("/compte/rappel-appli", {"code": "c", "etat": "faux"}, d["session"])
        self.assertEqual(statut, 401)
        self.assertTrue(r["reconnecter"])
        poster.assert_not_called()
        self.assertFalse(compte.connecte(d["session"]))
