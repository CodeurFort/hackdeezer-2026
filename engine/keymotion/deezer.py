"""Client minimal de l'API publique Deezer, sans clé.

Au-delà d'une dizaine de requêtes par seconde, Deezer renvoie une erreur de quota
à la place des données : on espace les appels et on vérifie chaque réponse.
"""
import copy
import http.client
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


class ErreurDeezer(RuntimeError):
    pass


def nom_simple(nom):
    """Pour comparer des noms : Deezer a parfois plusieurs fiches pour un même artiste (deux « Vacra »)
    et plusieurs identifiants pour un même morceau (trois « LES DIAMANTS DE BOKASSA »)."""
    return "".join(c for c in unicodedata.normalize("NFKD", nom.casefold()) if c.isalnum())


# Mémoire des réponses : le même appel dans les 10 minutes ne repart pas chez Deezer.
# Pas plus de 10 minutes : les liens d'extraits contenus dans les réponses expirent au bout de 15.
MEMOIRE_S = 600
MEMOIRE_TAILLE = 2000  # au-delà, on oublie ce qui a expiré : sans ça, la mémoire grossirait jusqu'au redémarrage
_memoire = {}


def appel(chemin, **params):
    url = BASE + chemin + ("?" + urllib.parse.urlencode(params) if params else "")
    with _verrou:
        trouve = _memoire.get(url)
    if trouve and time.monotonic() - trouve[0] < MEMOIRE_S:
        return copy.deepcopy(trouve[1])  # une copie : l'appelant peut la modifier sans toucher la mémoire
    donnees = _appel_reseau(chemin, url)
    with _verrou:
        _memoire[url] = (time.monotonic(), donnees)
        if len(_memoire) > MEMOIRE_TAILLE:
            limite = time.monotonic() - MEMOIRE_S
            for u in [u for u, (quand, _) in _memoire.items() if quand < limite]:
                del _memoire[u]
    return copy.deepcopy(donnees)


# Ce qu'un appel réseau peut lever : coupure, délai dépassé, réponse HTTP d'erreur (OSError, dont URLError),
# réponse tronquée (HTTPException), page qui n'est pas du JSON (ValueError).
PANNES = (OSError, http.client.HTTPException, ValueError)


def _appel_reseau(chemin, url):
    pannes = 0
    for essai in range(4):
        with _verrou:
            attente = _dernier[0] + INTERVALLE - time.monotonic()
            if attente > 0:
                time.sleep(attente)
            _dernier[0] = time.monotonic()
        try:
            with urllib.request.urlopen(url, timeout=15) as r:
                donnees = json.load(r)
        except PANNES as e:
            # Un second essai, puis on le dit : une erreur qui traverserait le serveur fermerait la connexion sans réponse.
            pannes += 1
            if pannes < 2:
                time.sleep(0.5)
                continue
            raise ErreurDeezer(f"{chemin} : Deezer ne répond pas ({type(e).__name__})") from None
        erreur = donnees.get("error") if isinstance(donnees, dict) else None
        if not erreur:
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


def pages_playlist(id_playlist):
    """Les titres d'une playlist, 100 par page. Page par page : un lien d'extrait ne vaut que 15 minutes,
    donc on analyse une page avant de demander la suivante."""
    index = 0
    while True:
        page = appel(f"/playlist/{id_playlist}/tracks", limit=100, index=index)
        yield page.get("data", [])
        if not page.get("next"):
            return
        index += 100


def telecharger(url, chemin):
    with urllib.request.urlopen(url, timeout=20) as r, open(chemin, "wb") as f:
        f.write(r.read())
