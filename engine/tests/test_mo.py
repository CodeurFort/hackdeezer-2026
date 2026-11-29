"""Mo au téléphone : l'adresse signée d'une conversation (sans réseau), et le fichier d'environnement mis à jour."""
import io
import json
import os
import tempfile
import unittest
import urllib.error
from pathlib import Path
from unittest import mock

from keymotion import mo


class Reponse(io.BytesIO):
    def __enter__(self):
        return self

    def __exit__(self, *a):
        return False


class AdresseSignee(unittest.TestCase):
    def setUp(self):
        env = mock.patch.dict(os.environ, {"ELEVENLABS_API_KEY": "cle-test", "ELEVENLABS_AGENT_ID": "agent_test"})
        env.start()
        self.addCleanup(env.stop)

    def test_pas_installe(self):
        with mock.patch.dict(os.environ, {"ELEVENLABS_AGENT_ID": ""}):
            self.assertFalse(mo.configure())
            with self.assertRaises(mo.ErreurMo):
                mo.url_signee()

    def test_demande_l_adresse_de_cet_agent_avec_la_cle(self):
        vu = {}

        def ouvrir(req, timeout):
            vu["url"], vu["cle"] = req.full_url, req.get_header("Xi-api-key")
            return Reponse(json.dumps({"signed_url": "wss://api.elevenlabs.io/v1/convai/conversation?x=1"}).encode())

        with mock.patch("urllib.request.urlopen", ouvrir):
            r = mo.url_signee()
        self.assertEqual(r, {"signed_url": "wss://api.elevenlabs.io/v1/convai/conversation?x=1"})
        self.assertIn("/v1/convai/conversation/get-signed-url?agent_id=agent_test", vu["url"])
        self.assertEqual(vu["cle"], "cle-test")

    def test_sans_adresse_c_est_une_erreur(self):
        with mock.patch("urllib.request.urlopen", lambda req, timeout: Reponse(b"{}")):
            with self.assertRaises(mo.ErreurMo):
                mo.url_signee()

    def test_refus_d_elevenlabs(self):
        def refuser(req, timeout):
            raise urllib.error.HTTPError(req.full_url, 401, "Unauthorized", {}, io.BytesIO(b'{"detail":"invalid"}'))

        with mock.patch("urllib.request.urlopen", refuser):
            with self.assertRaises(mo.ErreurMo) as e:
                mo.url_signee()
        self.assertIn("401", str(e.exception))
        self.assertNotIn("cle-test", str(e.exception))

    def test_panne_reseau(self):
        def couper(req, timeout):
            raise OSError("réseau coupé")

        with mock.patch("urllib.request.urlopen", couper):
            with self.assertRaises(mo.ErreurMo):
                mo.url_signee()


class FichierEnvironnement(unittest.TestCase):
    def test_remplace_ou_ajoute_sans_toucher_au_reste(self):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "ia.env"
            p.write_text("GRADIUM_API_KEY=secret\nELEVENLABS_AGENT_ID=ancien\n# note\n")
            mo.maj_env(p, {"ELEVENLABS_AGENT_ID": "agent_nouveau", "MO_VOICE_ID": "voix_1"})
            self.assertEqual(p.read_text().splitlines(),
                             ["GRADIUM_API_KEY=secret", "ELEVENLABS_AGENT_ID=agent_nouveau", "# note", "MO_VOICE_ID=voix_1"])


if __name__ == "__main__":
    unittest.main()
