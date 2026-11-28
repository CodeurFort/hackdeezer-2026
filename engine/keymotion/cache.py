"""Le squelette d'un titre Deezer, calculé une fois puis gardé dans le jeu de données (donnees.py).

L'extrait audio est téléchargé dans un dossier temporaire et supprimé après l'analyse :
seules nos mesures restent, dans engine/cache/keymotion.sqlite (ignoré par Git).
"""
import os
import tempfile
from concurrent.futures import ProcessPoolExecutor

from . import deezer, donnees, squelette


def lire(id_titre):
    return donnees.lire(id_titre)


def _analyser_titre(t):
    """Dans un processus de travail : télécharge l'extrait, mesure, efface l'audio."""
    if not t.get("preview"):
        return {"id": t["id"], "erreur": "pas d'extrait"}
    with tempfile.TemporaryDirectory() as dossier:
        chemin = os.path.join(dossier, "extrait.mp3")
        try:
            deezer.telecharger(t["preview"], chemin)
        except deezer.PANNES as e:  # un lien expiré ou une coupure : ce titre seulement, le lot continue
            return {"id": t["id"], "erreur": f"extrait injoignable ({type(e).__name__})"}
        try:
            f = squelette.analyser(chemin)
        except Exception as e:  # un extrait illisible ne doit pas faire tomber tout le lot
            return {"id": t["id"], "erreur": f"{type(e).__name__}: {e}"}
    return {"id": t["id"], "titre": t["title"], "artiste": {"id": t["artist"]["id"], "nom": t["artist"]["name"]}, **f}


_pool = None


def pool():
    global _pool
    if _pool is None:
        _pool = ProcessPoolExecutor(max_workers=int(os.environ.get("KEYMOTION_PROCESSUS", "3")))
    return _pool


def squelettes(titres):
    """{id: squelette} pour des titres Deezer (objets complets avec `preview`), en parallèle et en cache."""
    resultat, a_faire = {}, []
    for t in titres:
        s = lire(t["id"])
        if s:
            resultat[t["id"]] = s
        elif t["id"] not in {x["id"] for x in a_faire}:
            a_faire.append(t)
    for s in pool().map(_analyser_titre, a_faire):
        if "erreur" not in s:
            donnees.enregistrer(s)
        resultat[s["id"]] = s
    return resultat
