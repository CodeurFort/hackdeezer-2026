import unittest

from keymotion.public_demo import Quota, group, public_api


class PublicDemoTests(unittest.TestCase):
    def test_routes_and_legacy_paths_share_quota_groups(self):
        self.assertEqual(group("GET", "/mo/call"), group("GET", "/mo/appel"))
        self.assertEqual(group("GET", "/voice"), group("GET", "/voix"))
        self.assertEqual(group("POST", "/playlist"), "mix")
        self.assertEqual(group("GET", "/spyglass/abc-123"), "read")
        self.assertEqual(group("GET", "/callback"), "account")
        for path in ("/dataset", "/donnees", "/analysis", "/test", "/account/login"):
            self.assertIsNone(group("OPTIONS", path))
        self.assertIsNone(group("GET", "/playlist"))
        self.assertIsNone(group("POST", "/callback"))

    def test_minute_and_hour_limits(self):
        quota = Quota(2, 3)
        self.assertTrue(quota.take(0))
        self.assertTrue(quota.take(1))
        self.assertFalse(quota.take(59))
        self.assertTrue(quota.take(60))
        self.assertFalse(quota.take(3599))
        self.assertTrue(quota.take(3600))

    def test_preflight_does_not_consume_voice_quota(self):
        class Handler:
            def _repondre(self, code, _):
                return code

            def do_GET(self):
                return 200

            def do_OPTIONS(self):
                return 204

        handler = public_api(Handler)()
        handler.path = "/voice?text=Hello"
        handler.command = "OPTIONS"
        for _ in range(50):
            self.assertEqual(handler.do_OPTIONS(), 204)
        handler.command = "GET"
        for _ in range(45):
            self.assertEqual(handler.do_GET(), 200)
        handler.path = "/voix?texte=Hello"
        self.assertEqual(handler.do_GET(), 429)