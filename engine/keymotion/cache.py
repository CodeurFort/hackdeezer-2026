"""Le squelette d'un titre Deezer, calculé une fois puis gardé dans le jeu de données (donnees.py).

L'extrait audio est téléchargé dans un dossier temporaire et supprimé après l'analyse :
seules nos mesures restent, dans engine/cache/keymotion.sqlite (ignoré par Git).
"""
import heapq
import itertools
import os
import tempfile
import threading
from concurrent.futures import Future, ProcessPoolExecutor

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


PROCESSUS = int(os.environ.get("KEYMOTION_PROCESSUS", "3"))
_pool = None
_verrou = threading.Condition()
_file = []        # tas de (-priorité, id) : la demande la plus récente passe en premier
_attente = {}     # id → (Future, titre), pas encore commencé
_en_cours = {}    # id → Future, en analyse
_ordre = itertools.count(1)


def pool():
    global _pool
    if _pool is None:
        _pool = ProcessPoolExecutor(max_workers=PROCESSUS)
        for _ in range(PROCESSUS):
            threading.Thread(target=_distribuer, daemon=True).start()
    return _pool


def _distribuer():
    """Un fil par processus : il prend l'analyse la plus récemment demandée, la confie au processus, et attend."""
    while True:
        with _verrou:
            while not _file:
                _verrou.wait()
            _, i = heapq.heappop(_file)
            if i not in _attente:  # une entrée périmée : l'analyse a été remontée dans la file, ou faite
                continue
            fut, t = _attente.pop(i)
            _en_cours[i] = fut
        try:
            s = _pool.submit(_analyser_titre, t).result()
            if "erreur" not in s:
                donnees.enregistrer(s)  # avant de quitter _en_cours, pour qu'une demande trouve toujours l'un ou l'autre
        except Exception as e:  # réseau, base occupée : rien n'est gardé, une prochaine demande réessaiera ; ce fil continue
            s = {"id": i, "erreur": f"{type(e).__name__}: {e}"}
        with _verrou:
            del _en_cours[i]
        fut.set_result(s)


def lancer(titres):
    """Demande les squelettes sans les attendre : {id: Future}. Ce qui est déjà demandé n'est pas refait, mais passe devant."""
    priorite, futurs = next(_ordre), {}
    with _verrou:
        pool()
        for t in titres:
            i = t["id"]
            if i in futurs:
                continue
            if i in _en_cours:
                futurs[i] = _en_cours[i]
            elif i in _attente:
                futurs[i] = _attente[i][0]
                heapq.heappush(_file, (-priorite, i))
            elif s := lire(i):
                futurs[i] = Future()
                futurs[i].set_result(s)
            else:
                futurs[i] = Future()
                _attente[i] = (futurs[i], t)
                heapq.heappush(_file, (-priorite, i))
        _verrou.notify_all()
    return futurs


def squelettes(titres):
    """{id: squelette} pour des titres Deezer (objets complets avec `preview`), en parallèle et en cache."""
    return {i: f.result() for i, f in lancer(titres).items()}
