"""La voix de Mo : une phrase dite par Gradium, avec l'appel du serveur d'Eugene (app/server/server.mjs).

La clé GRADIUM_API_KEY reste dans le moteur et ne va jamais dans le navigateur. Chaque phrase n'est fabriquée
qu'une fois : le son est gardé sur le disque, sous l'empreinte de la voix et du texte."""
import hashlib
import http.client
import json
import os
import threading
import time
import urllib.error
import urllib.request

from .donnees import DOSSIER

TTS = "https://api.gradium.ai/api/speech/tts"
VOIX = os.environ.get("GRADIUM_VOICE_ID", "POBHtemksfWQbng0")  # Garrett, la voix grave et calme choisie par Eugene
MAX_CARACTERES = 600
# Gradium ne fabrique que 2 voix à la fois par clé (« Concurrency limit exceeded: 2 active sessions », vu le 28/11) :
# les demandes en plus attendent leur tour ici au lieu d'échouer.
SESSIONS = threading.BoundedSemaphore(int(os.environ.get("GRADIUM_SESSIONS", "2")))
_verrou = threading.Lock()
_en_cours = {}  # une phrase demandée deux fois en même temps n'est fabriquée qu'une fois


class ErreurVoix(Exception):
    pass


def configuree():
    return bool(os.environ.get("GRADIUM_API_KEY"))


def _gradium(texte):
    corps = json.dumps({"text": texte, "voice_id": VOIX, "output_format": "wav", "only_audio": True}).encode()
    for essai in range(3):
        req = urllib.request.Request(TTS, data=corps, method="POST", headers={
            "x-api-key": os.environ.get("GRADIUM_API_KEY", ""), "Content-Type": "application/json"})
        try:
            with SESSIONS, urllib.request.urlopen(req, timeout=30) as r:
                son = r.read()
            break
        except urllib.error.HTTPError as e:
            try:
                detail = e.read()[:300]
            except (OSError, http.client.HTTPException):
                detail = b""
            # Une autre appli sur la même clé (le serveur d'Eugene) peut occuper les 2 sessions : on attend un peu.
            if e.code == 400 and b"Concurrency" in detail and essai < 2:
                time.sleep(1 + essai)
                continue
            raise ErreurVoix(f"Gradium a répondu {e.code}") from None
        except (OSError, http.client.HTTPException):
            raise ErreurVoix("Gradium ne répond pas") from None
    # Un 200 ne prouve rien : seul un vrai fichier WAV est gardé, sinon une erreur serait servie comme un son.
    if son[:4] != b"RIFF" or son[8:12] != b"WAVE":
        raise ErreurVoix("Gradium n'a pas rendu de son")
    return son


def dire(texte):
    """Le son (WAV) de `texte` : fabriqué par Gradium la première fois, relu sur le disque ensuite."""
    texte = " ".join((texte or "").split())
    if not texte or len(texte) > MAX_CARACTERES:
        raise ValueError(f"le texte est obligatoire, {MAX_CARACTERES} caractères au plus")
    if not configuree():
        raise ErreurVoix("la voix n'est pas configurée : GRADIUM_API_KEY manque au moteur")
    fichier = DOSSIER / "voix" / hashlib.sha256(f"{VOIX}:{texte}".encode()).hexdigest()
    with _verrou:
        verrou = _en_cours.setdefault(fichier.name, threading.Lock())
    try:
        with verrou:
            if fichier.exists():
                return fichier.read_bytes()
            son = _gradium(texte)
            fichier.parent.mkdir(parents=True, exist_ok=True)
            provisoire = fichier.with_name(fichier.name + ".tmp")
            provisoire.write_bytes(son)
            provisoire.replace(fichier)  # un arrêt au milieu de l'écriture ne laisse pas un demi-son sous le nom final
            return son
    finally:
        with _verrou:
            _en_cours.pop(fichier.name, None)
