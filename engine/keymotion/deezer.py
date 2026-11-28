"""Client minimal de l'API publique Deezer, sans clé.

Au-delà d'une dizaine de requêtes par seconde, Deezer renvoie une erreur de quota
à la place des données : on espace les appels et on vérifie chaque réponse.
"""
import json
import threading
import time
import unicodedata
import urllib.parse
import urllib.request

BASE = "https://api.deezer.com"
INTERVALLE = 0.13  # environ 8 requêtes par seconde
_verrou = threading.Lock()
_dernier = [0.0]
# Les réponses restent 10 minutes en mémoire : les liens d'extrait qu'elles contiennent expirent au bout d'environ 15.
DUREE_CACHE = 600
_cache = {}  # shortcut: jamais vidé, quelques Mo sur une journée de démo ; purger les vieilles entrées s'il tourne des semaines


class ErreurDeezer(RuntimeError):
    pass


def nom_simple(nom):
    """Pour comparer des noms : Deezer a parfois plusieurs fiches pour un même artiste (deux « Vacra »)
    et plusieurs identifiants pour un même morceau (trois « LES DIAMANTS DE BOKASSA »)."""
    return "".join(c for c in unicodedata.normalize("NFKD", nom.casefold()) if c.isalnum())


def appel(chemin, **params):
    url = BASE + chemin + ("?" + urllib.parse.urlencode(params) if params else "")
    for essai in range(4):
        with _verrou:
            attente = _dernier[0] + INTERVALLE - time.monotonic()
            if attente > 0:
                time.sleep(attente)
            _dernier[0] = time.monotonic()
        with urllib.request.urlopen(url, timeout=15) as r:
            brut = r.read()
        donnees = json.loads(brut)
        erreur = donnees.get("error") if isinstance(donnees, dict) else None
        if not erreur:
            _cache[url] = (time.monotonic(), brut)
            return donnees
        if erreur.get("code") == 4:  # quota dépassé : on attend, puis on recommence
            time.sleep(1 + essai)
            continue
        raise ErreurDeezer(f"{chemin} : {erreur.get('message', erreur)}")
    raise ErreurDeezer(f"{chemin} : quota toujours dépassé")


def titre(id_titre):
    return appel(f"/track/{id_titre}")


def proches(id_artiste, limite=20):
    return appel(f"/artist/{id_artiste}/related", limit=limite).get("data", [])


def top(id_artiste, limite=1):
    return appel(f"/artist/{id_artiste}/top", limit=limite).get("data", [])


def classement(limite=100):
    return appel("/chart/0/tracks", limit=limite).get("data", [])


def telecharger(url, chemin):
    with urllib.request.urlopen(url, timeout=20) as r, open(chemin, "wb") as f:
        f.write(r.read())
