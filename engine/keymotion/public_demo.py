"""Limit the routes and work exposed by the single-process VPS demo."""
import re
import threading
import time
from collections import deque
from urllib.parse import urlsplit


def group(method, path):
    if method in {"GET", "OPTIONS"}:
        if path in {"/health", "/sante"}:
            return "health"
        if path in {"/voice", "/voix"}:
            return "voice"
        if path in {"/mo/call", "/mo/appel"}:
            return "call"
        if path in {"/search", "/recherche"} or re.fullmatch(r"/(?:artists|artiste)/[0-9]{1,15}", path):
            return "read"
        if path in {"/account", "/compte", "/account/mobile/login", "/compte/connexion-mobile", "/callback"}:
            return "account"
        if re.fullmatch(r"/(?:spyglass|longue-vue)/[\w-]{1,64}", path):
            return "read"
    if method in {"POST", "OPTIONS"}:
        if path in {"/playlist", "/clusters", "/grappes", "/spyglass", "/longue-vue"}:
            return "mix"
        if path in {"/warmup", "/prechauffer"}:
            return "warmup"
        if path in {"/account/mobile", "/account/logout", "/account/playlist", "/compte/mobile", "/compte/deconnexion", "/compte/playlist"}:
            return "account"
    return None


class Quota:
    def __init__(self, per_minute, per_hour):
        self.per_minute = per_minute
        self.per_hour = per_hour
        self.minute = deque()
        self.hour = deque()
        self.lock = threading.Lock()

    def take(self, now):
        with self.lock:
            for window, seconds in ((self.minute, 60), (self.hour, 3600)):
                while window and window[0] <= now - seconds:
                    window.popleft()
            if len(self.minute) >= self.per_minute or len(self.hour) >= self.per_hour:
                return False
            self.minute.append(now)
            self.hour.append(now)
            return True


def public_api(api):
    # shortcut: shared limits for one demo process; use an authenticated gateway for a public product.
    quotas = {key: Quota(*limit) for key, limit in {
        "voice": (45, 300), "call": (12, 80), "account": (60, 400),
        "mix": (30, 240), "warmup": (36, 300), "read": (150, 1200),
    }.items()}
    mix_slots = threading.BoundedSemaphore(4)
    voice_slots = threading.BoundedSemaphore(3)

    class DemoApi(api):
        def _dispatch(self, handler):
            path = urlsplit(self.path).path
            limit = group(self.command, path)
            if limit is None:
                return self._repondre(404, {"erreur": "Unknown demo route."})
            if self.command == "OPTIONS" or limit == "health":
                return handler()
            if self.command == "POST":
                try:
                    size = int(self.headers.get("Content-Length", 0))
                except ValueError:
                    return self._repondre(400, {"erreur": "Invalid request size."})
                if self.headers.get("Transfer-Encoding") or not 0 <= size <= 4096:
                    return self._repondre(413, {"erreur": "The demo accepts request bodies up to 4 KB."})
            slots = mix_slots if limit == "mix" else voice_slots if limit == "voice" else None
            if slots and not slots.acquire(blocking=False):
                return self._repondre(429, {"erreur": "The demo is busy. Try again in a moment."})
            try:
                if not quotas[limit].take(time.monotonic()):
                    return self._repondre(429, {"erreur": "The demo has reached its request limit. Try again later."})
                return handler()
            finally:
                if slots:
                    slots.release()

        def log_request(self, code="-", size="-"):
            self.log_message('"%s %s %s" %s %s', self.command, self.path.partition("?")[0], self.request_version, code, size)

        def do_GET(self):
            return self._dispatch(super().do_GET)

        def do_POST(self):
            return self._dispatch(super().do_POST)

        def do_OPTIONS(self):
            return self._dispatch(super().do_OPTIONS)

    return DemoApi