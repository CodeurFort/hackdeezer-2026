"""L'API du moteur Keymotion pour l'appli.

    python -m keymotion.serveur              # http://localhost:8787
    python -m keymotion.serveur --base 100   # analyse les 100 premiers titres du classement Deezer, puis quitte

GET  /health
POST /analysis     {"ids": [3135556]}                       → le squelette de chaque titre
POST /playlist     {"seeds": [ids], "commande": "garde cette basse, plus lent", "poids": {"rythme": 0.75, "basse": 0.25}}
                   → la veine et 5 titres : 3 que tu aimes + 2 d'artistes émergents, avec leurs raisons
                   (poids : facultatif ; une couche absente vaut 0 ; sans poids, chaque couche compte autant ;
                    n_emergents : 2 par défaut, de 1 à 10, classés du plus proche au moins proche ;
                    budget_s : 8 par défaut, attente maximale des analyses des candidats ; stats : valeurs mesurées des seeds)
POST /warmup       {"ids": [ids]}                            → répond tout de suite ; en arrière-plan, analyse ces titres
                   et les candidats émergents de leurs artistes : le mix ou l'exploration qui suit les trouve prêts
POST /listening-test {"seeds": [ids]}                        → des paires pour le test d'écoute
POST /feedback     {"personne", "trait", "avec", "sans", "garde", "seeds", "similarites"} → note un essai du test
POST /similarities {"seeds": [ids], "ids": [ids], "poids": {...}}  → la ressemblance de titres avec ces favoris
POST /clusters     {"ids": [ids], "seuil": 0.9}               → les veines de ces titres : familles qui se ressemblent,
                   avec leur trio, leurs traits communs et un nom (la Spyglass s'en sert sur les favoris)
GET  /feedback                                              → le bilan du test d'écoute
GET  /voice?text=…                                           → la phrase dite par Gradium (WAV), pour présenter un artiste
GET  /artists/<id>                                          → l'artiste (fans, photo) et ses 5 titres les plus écoutés, pour Verynext
GET  /mo/call                                               → Mo au téléphone : l'adresse signée d'une conversation avec l'agent vocal (ElevenLabs)
GET  /account                                               → la Spyglass : le moteur est-il configuré, l'auditeur connecté ?
GET  /account/login  puis  GET /callback                    → la connexion Deezer (PKCE), par le serveur de Vite sur le port 3000
                   (?retour=keymotion://… ou http://localhost:8081/… : l'appli mobile récupère sa session dans l'adresse,
                    puis l'envoie dans l'en-tête X-Keymotion-Session au lieu du cookie)
POST /spyglass     {"n_emergents": 5, "langue": "en", "veine": 0} → lance la Spyglass sur les favoris ; GET /spyglass/<id> la suit
                   (veine : facultatif, le numéro de la veine à creuser ; sinon une veine tirée au sort, les grandes plus souvent)
POST /account/playlist {"titre": "…", "description": "…", "ids": [ids]} → écrit la playlist dans le compte Deezer connecté
                   (titres dans l'ordre donné ; chaque appel crée une nouvelle playlist) → {"id", "lien"}
GET  /dataset                                               → le résumé du jeu de données
GET  /dataset/trait?nom=basse_descend&emergents=1             → les morceaux qui ont ce trait
GET  /search?q=…                                            → la recherche Deezer (pour la page du test)
GET  /test                                                   → la page du test d'écoute
"""
import argparse
import http.cookies
import json
import os
import secrets
import threading
import time
import traceback
from concurrent.futures import FIRST_COMPLETED, Future, ThreadPoolExecutor, as_completed, wait as attente
from pathlib import Path
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from . import cache, compte, deezer, donnees, grappes, mo, veine, voix
from .squelette import LANGUES

# 50 000 fans sur Deezer : à 100 000, Kacey Musgraves (81 981) et Lainey Wilson (58 498) passaient pour émergentes.
EMERGENT_MAX = int(os.environ.get("KEYMOTION_EMERGENT_MAX", "50000"))
N_CANDIDATS = int(os.environ.get("KEYMOTION_CANDIDATS", "16"))
PLAYLIST_BUDGET_S = 8
# Les appels à Deezer en parallèle : chacun attend surtout le réseau, et deezer.appel garde le rythme de 8 par seconde.
# Ne jamais l'appeler depuis une de ses propres tâches : elle attendrait une place qu'elle occupe.
_reseau = ThreadPoolExecutor(8)


def base():
    return donnees.liste("base")


def construire_base(n):
    titres = deezer.classement(n)
    cache.squelettes(titres)
    donnees.definir_liste("base", [t["id"] for t in titres])
    return len(base())


def choisir_artistes(listes, titres_seeds, celebres=()):
    """Chacun son tour dans chaque liste de proches : les artistes sous EMERGENT_MAX fans, ni déjà vus ni ceux de l'auditeur.

    Une petite fiche d'un artiste connu (« Guy2bezbar », quand « Guy2Bezbar » a 566 907 fans) n'est pas émergente :
    on écarte tout nom porté par une fiche à EMERGENT_MAX fans ou plus, vue dans ces listes ou dans `celebres`.
    """
    vus_ids = {t["artist"]["id"] for t in titres_seeds}
    vus_noms = {deezer.nom_simple(t["artist"]["name"]) for t in titres_seeds}
    vus_noms |= set(celebres) | {deezer.nom_simple(a["name"]) for l in listes for a in l if a.get("nb_fan", 0) >= EMERGENT_MAX}
    retenus = []
    for rang in range(max(map(len, listes), default=0)):
        for l in listes:
            if rang >= len(l):
                continue
            a = l[rang]
            if a["id"] in vus_ids or deezer.nom_simple(a["name"]) in vus_noms or a.get("nb_fan", EMERGENT_MAX) >= EMERGENT_MAX:
                continue
            vus_ids.add(a["id"])
            vus_noms.add(deezer.nom_simple(a["name"]))
            retenus.append(a)
    return retenus


def sans_homonyme_celebre(artistes):
    """Écarte les petites fiches d'artistes connus, même jamais vus : on cherche chaque nom sur Deezer, et une fiche
    du même nom à EMERGENT_MAX fans ou plus le disqualifie (« Guy2bezbar », 18 461 fans, face à « Guy2Bezbar », 566 907).
    Les fiches trouvées entrent dans le jeu de données : la fois suivante, `noms_celebres` les connaît."""
    gardes = []
    recherches = _reseau.map(lambda a: deezer.appel("/search/artist", q=a["name"], limit=5).get("data", []), artistes)
    for a, trouves in zip(artistes, recherches):
        donnees.noter_artistes(trouves)
        if not any(deezer.nom_simple(x["name"]) == deezer.nom_simple(a["name"]) and x.get("nb_fan", 0) >= EMERGENT_MAX
                   for x in trouves):
            gardes.append(a)
    return gardes


def titre_de(artiste):
    """Le titre le plus écouté dont l'artiste est l'artiste principal.

    Le « top » d'un artiste peut commencer par un featuring sur le morceau d'un autre, souvent plus connu :
    « HELLO (feat. JEY BROWNIE & Josman) » est un titre de Guy2Bezbar (566 981 fans). Le prendre ferait passer
    une star pour émergente, avec le nombre de fans de l'artiste invité.
    """
    return next((t for t in deezer.top(artiste["id"], 5) if t["artist"]["id"] == artiste["id"] and t.get("preview")), None)


def candidats_emergents(titres_seeds):
    """Les artistes proches de ceux de l'auditeur qui ont moins de EMERGENT_MAX fans, et leur titre le plus écouté.

    Renvoie aussi, pour chaque titre candidat, l'artiste de l'auditeur dont il est le voisin (son « origine ») :
    le test d'écoute s'en sert pour comparer deux titres du même voisinage, donc de genre proche.
    """
    exclus = {t["artist"]["id"] for t in titres_seeds}
    sources = list(dict.fromkeys(t["artist"]["id"] for t in titres_seeds))
    cercle1 = list(_reseau.map(deezer.proches, sources))
    # Les proches d'artistes connus sont souvent connus : on ajoute les proches des moins suivis du premier cercle.
    moins_suivis = sorted(((a, s) for s, l in zip(sources, cercle1) for a in l if a["id"] not in exclus),
                          key=lambda x: x[0].get("nb_fan", 0))[:6]
    listes = cercle1 + list(_reseau.map(lambda x: deezer.proches(x[0]["id"]), moins_suivis))
    origines_listes = sources + [s for _, s in moins_suivis]
    donnees.noter_artistes([a for l in listes for a in l])  # leur nombre de fans, pour le jeu de données
    retenus = choisir_artistes(listes, titres_seeds, donnees.noms_celebres(EMERGENT_MAX))
    retenus = sans_homonyme_celebre(retenus[:N_CANDIDATS + 4])
    titres, vus, origines = [], set(), {}
    for a, t in zip(retenus[:N_CANDIDATS], _reseau.map(titre_de, retenus[:N_CANDIDATS])):
        if t and deezer.nom_simple(t["title"]) not in vus:
            vus.add(deezer.nom_simple(t["title"]))
            t["artist"] = {**t["artist"], **{k: a[k] for k in ("picture_medium", "picture_xl", "nb_fan") if k in a}}
            titres.append(t)
            origines[t["id"]] = next(o for l, o in zip(listes, origines_listes) if any(x["id"] == a["id"] for x in l))
    return titres, origines


def dedoublonner(titres):
    """Deux versions du même morceau (même titre, même artiste) ne comptent qu'une fois dans ta veine."""
    vus, garde = set(), []
    for t in titres:
        cle = (deezer.nom_simple(t["title"]), deezer.nom_simple(t["artist"]["name"]))
        if cle not in vus:
            vus.add(cle)
            garde.append(t)
    return garde


def _langue(corps):
    langue = corps.get("langue", "fr")
    if langue not in LANGUES:
        raise ValueError(f"langue : {'/'.join(LANGUES)}")
    return langue


def _seeds(ids):
    if not ids:
        raise ValueError("il faut au moins un titre dans seeds")
    return dedoublonner(list(_reseau.map(deezer.titre, [int(i) for i in ids])))


def _ids(ids, nom, maximum):
    if (not isinstance(ids, list) or not 1 <= len(ids) <= maximum
            or not all(type(i) is int and i > 0 for i in ids)):
        raise ValueError(f"{nom} : une liste de 1 à {maximum} identifiants de titres Deezer")
    return ids


def route_squelette(corps):
    return {"morceaux": cache.squelettes([deezer.titre(int(i)) for i in corps.get("ids", [])])}


DUREE_PLAYLIST = 600  # comme deezer.MEMOIRE_S : les liens d'extrait des titres renvoyés expirent
_playlists = {}  # corps de la demande → (instant, Future) : la même demande, prête ou en cours, n'est calculée qu'une fois
_verrou_playlists = threading.Lock()


def route_playlist(corps):
    """L'appli envoie la demande dès qu'on choisit un titre, avant « Create my mix » : ce bouton retrouve alors le calcul."""
    cle = json.dumps(corps, sort_keys=True)
    with _verrou_playlists:
        maintenant = time.monotonic()
        for k in [k for k, (quand, _) in _playlists.items() if maintenant - quand > DUREE_PLAYLIST]:
            del _playlists[k]
        calcul = _playlists.get(cle, (None, None))[1]
        a_moi = calcul is None
        if a_moi:
            calcul = Future()
            _playlists[cle] = (maintenant, calcul)
    if a_moi:
        try:
            resultat = calculer_playlist(corps)
        except Exception as e:  # une erreur ne se garde pas : la demande suivante recommence
            with _verrou_playlists:
                if _playlists.get(cle, (None, None))[1] is calcul:
                    del _playlists[cle]
            calcul.set_exception(e)
        else:
            if not any(t.get("emerging") for t in resultat["tracks"]):
                # Les candidats peuvent encore finir : la même demande doit pouvoir les retrouver.
                with _verrou_playlists:
                    if _playlists.get(cle, (None, None))[1] is calcul:
                        del _playlists[cle]
            calcul.set_result(resultat)
    return calcul.result()


def calculer_playlist(corps):
    debut = time.monotonic()
    veine.normaliser_poids(corps.get("poids"))  # vérifiés avant d'appeler Deezer : une erreur répond 400 tout de suite
    # n_emergents (2 par défaut, 10 au plus) : un client peut demander plus d'émergents, classés du plus proche
    # au moins proche, pour en tirer 2 au sort et varier la playlist sans sortir de la veine. Vérifié lui aussi avant Deezer.
    n_emergents = max(1, min(int(corps.get("n_emergents", 2)), 10))
    langue = _langue(corps)
    budget = corps.get("budget_s")
    if budget is None:
        budget = PLAYLIST_BUDGET_S
    if isinstance(budget, bool) or not isinstance(budget, (int, float)) or not 1 <= budget <= 60:
        raise ValueError("budget_s : un nombre de secondes entre 1 et 60")
    return composer(_seeds(_ids(corps.get("seeds"), "seeds", 3)), corps, n_emergents, langue, debut, budget=budget)


def _prechauffer_titres(ids):
    """Analyse ces titres et les candidats émergents de leurs trois premiers, sans que personne n'attende.
    Silencieux : en cas d'échec, la demande suivante refera tout elle-même."""
    try:
        titres = [t for t in _seeds(ids) if t.get("preview")]
        cache.lancer(titres)
        candidats, _ = candidats_emergents(titres[:3])
        cache.lancer(candidats)
    except Exception:
        pass


def route_prechauffer(corps):
    """Dès qu'un titre est choisi, aimé ou ajouté : le travail commence avant même « Start the mix »."""
    ids = _ids(corps.get("ids"), "ids", 40)
    threading.Thread(target=_prechauffer_titres, args=(ids,), daemon=True).start()
    return {"lance": len(ids)}


def au_plus_un_deja_aime(candidats, aimes):
    """Au plus un titre que l'auditeur aime déjà parmi les candidats : le premier venu ; les autres sont écartés.
    Le reste de la liste garde son ordre."""
    garde, vu = [], False
    for c in candidats:
        if c["id"] in aimes:
            if vu:
                continue
            vu = True
        garde.append(c)
    return garde


def composer(titres, corps, n_emergents, langue, debut, budget, aimes=None):
    """La playlist 3 + n à partir de titres Deezer déjà choisis ; les favoris de la Spyglass passent aussi par ici.
    Le mix garde ce qui est prêt à la fin du budget ; la Spyglass attend plus si son lot est trop petit.
    `aimes` : les titres que l'auditeur aime déjà (ses favoris Deezer) ; au plus un d'entre eux peut être proposé."""
    futurs_seeds = cache.lancer(titres)  # les titres choisis s'analysent pendant qu'on cherche les candidats
    candidats, _ = candidats_emergents(titres)
    seeds = [f.result() for f in futurs_seeds.values()]
    seeds = [s for s in seeds if "erreur" not in s]
    minimum = min(len(candidats), n_emergents + 2) if aimes is not None else 0
    sq = attendre(cache.lancer(candidats), budget, minimum) if seeds else {}
    cands = [sq[t["id"]] for t in candidats if "erreur" not in sq.get(t["id"], {"erreur": True})]
    if aimes:
        cands = au_plus_un_deja_aime(cands, aimes)
    reglages = corps.get("reglages") or (veine.lire_commande(corps["commande"]) if corps.get("commande") else {})
    reference = base()
    res = veine.playlist(seeds, cands, reference, reglages, langue=langue, poids=corps.get("poids"), n_emergents=n_emergents)
    par_id = {t["id"]: t for t in titres + candidats}
    tracks = [{**par_id[a["id"]], "emerging": False, "raisons": [], "score": a["score"], "similarites": a["similarites"]}
              for a in res["aimes"]]
    tracks += [{**par_id[e["id"]], "emerging": True, "raisons": e["raisons"], "score": e["score"],
                "similarites": e["similarites"]} for e in res["emergents"]]
    return {"veine": res["veine"], "profil": res["profil"], "poids": res["poids"], "reglages": res["reglages"], "tracks": tracks,
            **({"stats": res["stats"]} if res.get("stats") else {}),
            "candidats_analyses": len(cands), "base": len(reference), "duree_s": round(time.monotonic() - debut, 1)}


def route_grappes(corps):
    """Les veines de n'importe quels titres Deezer, sans compte : pour régler le seuil et vérifier à l'oreille."""
    langue = _langue(corps)
    seuil = corps.get("seuil")  # facultatif : sans lui, le seuil est trouvé pour ces titres (grappes.seuil_auto)
    if seuil is not None and (isinstance(seuil, bool) or not isinstance(seuil, (int, float)) or not 0 <= seuil <= 1):
        raise ValueError("seuil : un nombre entre 0 et 1")
    titres = [t for t in _seeds(_ids(corps.get("ids"), "ids", 40)) if t.get("preview")]
    sq = cache.squelettes(titres)
    mesures = [sq[t["id"]] for t in titres if "erreur" not in sq[t["id"]]]
    r = grappes.grappes(mesures, base(), seuil, langue)
    noms = {t["id"]: f"{t['title']} · {t['artist']['name']}" for t in titres}
    for v in r["veines"]:
        v["titres"] = [noms[i] for i in v["ids"]]
        v["trio"]["titres"] = [noms[i] for i in v["trio"]["ids"]]
    r["isoles_titres"] = [noms[i] for i in r["isoles"]]
    r["analyses"] = len(mesures)
    return r


def route_test(corps):
    veine.normaliser_poids(corps.get("poids"))  # vérifiés avant d'appeler Deezer : une erreur répond 400 tout de suite
    langue = _langue(corps)
    titres = _seeds(corps.get("seeds"))
    candidats, origines = candidats_emergents(titres)
    sq = cache.squelettes(titres + candidats)
    res = veine.paires_test([sq[t["id"]] for t in titres if "erreur" not in sq[t["id"]]],
                            [sq[t["id"]] for t in candidats if "erreur" not in sq[t["id"]]], base(), langue=langue,
                            origines=origines, poids=corps.get("poids"))
    par_id = {t["id"]: t for t in candidats}
    for p in res["paires"]:
        p["avec"], p["sans"] = par_id[p["avec"]], par_id[p["sans"]]
    return res


def route_retour(corps):
    donnees.ajouter_retour(corps.get("personne"), corps.get("trait"), corps["avec"], corps["sans"], corps.get("garde"),
                           corps.get("note"), corps.get("seeds"), corps.get("similarites"))
    return donnees.bilan_retours()


def route_similarites(corps):
    """Pour la pondération : la ressemblance de n'importe quels titres avec des favoris, couche par couche."""
    veine.normaliser_poids(corps.get("poids"))  # vérifiés avant d'appeler Deezer : une erreur répond 400 tout de suite
    titres = _seeds(corps.get("seeds"))
    autres = [deezer.titre(int(i)) for i in corps.get("ids", [])]
    sq = cache.squelettes(titres + autres)
    seeds = [sq[t["id"]] for t in titres if "erreur" not in sq[t["id"]]]
    pc, ech, pw = veine.profil_complet(seeds), veine.echelles(base()), veine.normaliser_poids(corps.get("poids"))
    morceaux = {}
    for t in autres:
        if "erreur" in sq[t["id"]]:
            morceaux[t["id"]] = {"erreur": sq[t["id"]]["erreur"]}
            continue
        sims = veine.similarites(sq[t["id"]], pc, ech)
        morceaux[t["id"]] = {"titre": t["title"], "artiste": t["artist"]["name"], "score": veine.note(sims, pw),
                             "similarites": sims}
    return {"poids": pw, "morceaux": morceaux}


PAGE_TEST = Path(__file__).with_name("test.html")
N_FAVORIS = int(os.environ.get("KEYMOTION_FAVORIS", "40"))
# Le temps que la Spyglass accorde à chaque série d'analyses (les favoris, puis les candidats émergents) avant de
# continuer avec ce qui est prêt. Le reste s'analyse quand même en arrière-plan : la fouille suivante l'aura.
BUDGET_S = float(os.environ.get("KEYMOTION_BUDGET_S", "10"))


def attendre(futurs, budget, minimum, suivre=None):
    """Les squelettes prêts dans le temps donné : {id: squelette}, erreurs comprises.
    Au bout de `budget` secondes, on continue avec ce qui est fini, pourvu qu'il y ait au moins `minimum` squelettes
    sans erreur ; sinon on attend jusqu'à les avoir (ou jusqu'à la fin). `suivre(fait)` suit la progression."""
    ids = {f: i for i, f in futurs.items()}
    prets, reste, fin = {}, set(futurs.values()), time.monotonic() + budget
    while reste:
        bons = sum("erreur" not in s for s in prets.values())
        maintenant = time.monotonic()
        if maintenant >= fin and bons >= minimum:
            finis = {f for f in reste if f.done()}
            reste = set()
        else:
            finis, reste = attente(reste, timeout=None if maintenant >= fin else fin - maintenant, return_when=FIRST_COMPLETED)
        for f in finis:
            prets[ids[f]] = f.result()
        if finis and suivre:
            suivre(len(prets))
    return prets
_fouilles, _verrou_fouilles = {}, threading.Lock()


def fiches_favoris(ids, suivre=None):
    """Les fiches Deezer des favoris, demandées en parallèle (au rythme de deezer.appel), dans l'ordre des favoris.
    `suivre(fait, fiche)` est appelé à chaque fiche reçue, pour la progression de Mo ; une fiche introuvable est sautée."""
    demandes = {_reseau.submit(deezer.titre, i): i for i in ids}
    fiches, fait = {}, 0
    for f in as_completed(demandes):
        fait += 1
        try:
            fiches[demandes[f]] = f.result()
        except deezer.ErreurDeezer:
            continue
        finally:
            if suivre:
                suivre(fait, fiches.get(demandes[f]))
    return [fiches[i] for i in ids if i in fiches]


def prechauffer(id_session):
    """Dès la connexion à Deezer : lit les favoris et lance leur analyse, sans rien attendre. Quand l'auditeur ouvre
    la Spyglass, ses fiches sont en mémoire et ses analyses faites ou en cours : la fouille démarre presque aussitôt.
    Silencieux : en cas d'échec, la Spyglass refera tout elle-même."""
    try:
        titres = fiches_favoris(compte.favoris(id_session, N_FAVORIS)["ids"])
        cache.lancer([t for t in titres if t.get("preview")])
    except Exception:
        pass


def _longue_vue(fouille, id_session, corps, n_emergents, langue):
    """La Spyglass, pas à pas : chaque étape met à jour `fouille`, que l'appli lit pour montrer Mo au travail."""
    debut = time.monotonic()
    try:
        fouille.update(etape="favoris")
        fav = compte.favoris(id_session, N_FAVORIS)
        fouille["favoris_total"] = fav["total"]
        if len(fav["ids"]) < 3:
            raise ValueError("Spyglass needs at least 3 favourite songs on your Deezer account")
        fouille.update(etape="titres", fait=0, total=len(fav["ids"]))

        def suivre(fait, fiche):
            fouille.update(fait=fait)
            pochette = ((fiche or {}).get("album") or {}).get("cover_medium")
            if pochette:  # l'appli les fait défiler dans la longue-vue pendant que Mo écoute
                fouille.setdefault("pochettes", []).append(pochette)

        # Les fiches en parallèle (comme les autres appels à Deezer depuis la contribution d'Eugene), puis toutes les
        # analyses lancées d'un coup dans la file de cache.py : les processus d'analyse ne s'arrêtent jamais.
        titres = dedoublonner([t for t in fiches_favoris(fav["ids"], suivre) if t.get("preview")])
        futurs = cache.lancer(titres)
        fouille.update(etape="analyse", fait=0, total=len(titres))
        # Pas plus de BUDGET_S secondes d'attente si au moins 3 favoris sont prêts : les autres finissent en arrière-plan.
        sq = attendre(futurs, BUDGET_S, 3, lambda fait: fouille.update(fait=fait))
        fouille["en_attente"] = len(titres) - len(sq)
        mesures = [sq[t["id"]] for t in titres if "erreur" not in sq.get(t["id"], {"erreur": True})]
        fouille.update(etape="veine", fait=len(mesures), total=len(titres))
        if len(mesures) < 3:
            raise ValueError("Mo could not listen to 3 of your favourite songs: Deezer has no preview for them")
        # Les veines de l'auditeur (grappes.py) : ses favoris regroupés par squelette. On en creuse une, tirée au sort
        # (ou choisie par l'appli) ; sans famille d'au moins 3 titres, le trio le plus soudé de tous les favoris.
        fam = grappes.grappes(mesures, base(), langue=langue)
        choix = corps.get("veine")
        if fam["veines"]:
            v = (fam["veines"][choix] if isinstance(choix, int) and not isinstance(choix, bool) and 0 <= choix < len(fam["veines"])
                 else grappes.tirer(fam["veines"]))
            t3 = {**v["trio"], "veine": v["nom"], "numero": fam["veines"].index(v)}
        else:
            t3 = veine.trio(mesures, base())
        fouille["veines"] = [{"nom": v["nom"], "taille": v["taille"], "cohesion": v["cohesion"], "ids": v["ids"]}
                             for v in fam["veines"]]
        par_id = {t["id"]: t for t in titres}
        fouille.update(etape="exploration")
        aimes = set(fav.get("tous") or fav["ids"])
        mix = composer([par_id[i] for i in t3["ids"]], corps, n_emergents, langue, debut, budget=BUDGET_S, aimes=aimes)
        for t in mix["tracks"]:
            t["deja_aime"] = t["id"] in aimes  # l'appli s'en sert aussi : jamais plus d'un titre déjà aimé à l'écran
        fouille.update(etape="fini", resultat={**mix, "trio": t3, "veines": fouille["veines"],
                                                "favoris": {"total": fav["total"], "ecoutes": len(mesures)}})
    except compte.ErreurCompte as e:
        fouille.update(etape="erreur", erreur=str(e), reconnecter=True)
    except Exception as e:  # une fouille en arrière-plan dit toujours pourquoi elle s'arrête
        fouille.update(etape="erreur", erreur=f"{type(e).__name__}: {e}")


def route_longue_vue(corps, id_session):
    veine.normaliser_poids(corps.get("poids"))  # vérifiés avant d'appeler Deezer, comme pour /playlist
    n_emergents = max(1, min(int(corps.get("n_emergents", 2)), 10))
    langue = _langue(corps)
    if not compte.connecte(id_session):
        raise compte.ErreurCompte("pas connecté à Deezer")
    fouille = {"id": secrets.token_urlsafe(8), "session": id_session, "etape": "depart", "fait": 0, "total": 0}
    with _verrou_fouilles:
        for vieille in list(_fouilles)[:-20]:  # on garde les 20 dernières
            del _fouilles[vieille]
        _fouilles[fouille["id"]] = fouille
    threading.Thread(target=_longue_vue, args=(fouille, id_session, corps, n_emergents, langue), daemon=True).start()
    return {"fouille": fouille["id"]}


def route_deconnexion(corps, id_session):
    compte.deconnecter(id_session)
    return {"connecte": False}


def route_playlist_deezer(corps, id_session):
    """Écrit la playlist dans le compte Deezer de l'auditeur : le titre, une description, les titres dans l'ordre."""
    if not compte.connecte(id_session):
        raise compte.ErreurCompte("pas connecté à Deezer")
    ids = corps.get("ids")
    if not isinstance(ids, list) or not ids or len(ids) > 100:
        raise ValueError("ids : une liste de 1 à 100 titres Deezer")
    return compte.creer_playlist(id_session, corps.get("titre") or "Keymotion", corps.get("description") or "", ids)


# Les routes qui ont besoin de la session du navigateur (le cookie posé à la connexion Deezer).
ROUTES_COMPTE = {"/spyglass": route_longue_vue, "/account/logout": route_deconnexion,
                 "/account/playlist": route_playlist_deezer}

ROUTES = {"/analysis": route_squelette, "/playlist": route_playlist, "/listening-test": route_test, "/feedback": route_retour,
          "/similarities": route_similarites, "/clusters": route_grappes, "/warmup": route_prechauffer}

# Installed clients still use these paths. Dispatch directly so methods, bodies and sessions survive.
LEGACY_ROUTES = {
    "/sante": "/health", "/squelette": "/analysis", "/prechauffer": "/warmup", "/test-ecoute": "/listening-test",
    "/similarites": "/similarities", "/grappes": "/clusters",
    "/recherche": "/search", "/donnees": "/dataset", "/donnees/trait": "/dataset/trait", "/voix": "/voice",
    "/mo/appel": "/mo/call", "/compte": "/account", "/compte/connexion": "/account/login",
    "/compte/connexion-mobile": "/account/mobile/login", "/compte/mobile": "/account/mobile",
    "/compte/deconnexion": "/account/logout", "/compte/playlist": "/account/playlist", "/longue-vue": "/spyglass",
}


class Api(BaseHTTPRequestHandler):
    def log_request(self, code="-", size="-"):
        # The callback query contains a Deezer authorization code; do not put it in access logs.
        if self.path and self.path.split("?", 1)[0] == "/callback":
            self.log_message('"%s /callback %s" %s %s', self.command, self.request_version, code, size)
        else:
            super().log_request(code, size)

    def _entetes(self, code, longueur=0):
        self.send_response(code)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, X-Keymotion-Session")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(longueur))
        self.end_headers()

    def _repondre(self, code, donnees):
        corps = json.dumps(donnees, ensure_ascii=False).encode()
        self._entetes(code, len(corps))
        self.wfile.write(corps)

    def _son(self, corps):
        self.send_response(200)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Content-Type", "audio/wav")
        self.send_header("Content-Length", str(len(corps)))
        self.send_header("Cache-Control", "public, max-age=86400")  # une même phrase donne toujours le même son
        self.end_headers()
        self.wfile.write(corps)

    def do_OPTIONS(self):
        self._entetes(204)

    def _id_session(self):
        # L'appli mobile n'a pas le cookie du navigateur : elle envoie sa session dans un en-tête.
        if self.headers.get("X-Keymotion-Session"):
            return self.headers["X-Keymotion-Session"]
        try:
            c = http.cookies.SimpleCookie(self.headers.get("Cookie", ""))
        except http.cookies.CookieError:
            return ""
        return c[compte.COOKIE].value if compte.COOKIE in c else ""

    def _rediriger(self, adresse, id_session=None):
        self.send_response(302)
        self.send_header("Location", adresse)
        if id_session:
            securise = "; Secure" if self.headers.get("X-Forwarded-Proto") == "https" else ""
            self.send_header("Set-Cookie", f"{compte.COOKIE}={id_session}; Path=/; HttpOnly; SameSite=Lax; Max-Age={compte.DUREE_S}{securise}")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Content-Length", "0")
        self.end_headers()

    def _page(self, chemin):
        corps = chemin.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(corps)))
        self.end_headers()
        self.wfile.write(corps)

    def _toujours_repondre(self, traiter):
        try:
            traiter()
        except (BrokenPipeError, ConnectionResetError):
            pass  # l'auditeur est parti avant la réponse : plus personne à qui répondre
        except Exception:
            traceback.print_exc()
            self._repondre(500, {"erreur": "le moteur a trébuché : réessaie"})

    def do_GET(self):
        self._toujours_repondre(self._get)

    def do_POST(self):
        self._toujours_repondre(self._post)

    def _get(self):
        url = urllib.parse.urlsplit(self.path)
        q = dict(urllib.parse.parse_qsl(url.query))
        path = "/feedback" if url.path == "/retours" else LEGACY_ROUTES.get(url.path, url.path)
        for prefix, nouveau in (("/artiste/", "/artists/"), ("/longue-vue/", "/spyglass/")):
            if path.startswith(prefix):
                path = nouveau + path[len(prefix):]
                break
        if path == "/test":
            self._page(PAGE_TEST)
        elif path == "/search" and q.get("q"):
            try:
                self._repondre(200, {"titres": deezer.appel("/search", q=q["q"][:100], limit=12).get("data", [])})
            except deezer.ErreurDeezer as e:
                self._repondre(502, {"erreur": str(e)})
        elif path == "/health":
            self._repondre(200, {"ok": True, "base": len(base()), "emergent_max": EMERGENT_MAX, "voix": voix.configuree()})
        elif path == "/dataset":
            self._repondre(200, donnees.resume())
        elif path == "/dataset/trait" and q.get("nom"):
            self._repondre(200, {"morceaux": donnees.morceaux_avec(q["nom"], EMERGENT_MAX if q.get("emergents") else None)})
        elif path == "/feedback":
            self._repondre(200, donnees.bilan_retours())
        elif path.startswith("/artists/") and path.rsplit("/", 1)[1].isdigit():
            id_artiste = int(path.rsplit("/", 1)[1])
            try:
                a = deezer.appel(f"/artist/{id_artiste}")
                titres = [t for t in deezer.top(id_artiste, 5) if t.get("preview")]
                self._repondre(200, {"artiste": {k: a.get(k) for k in ("id", "name", "picture_xl", "picture_big", "nb_fan")}, "titres": titres})
            except deezer.ErreurDeezer as e:
                self._repondre(502, {"erreur": str(e)})
        elif path == "/voice":
            try:
                self._son(voix.dire(q.get("text", q.get("texte", ""))))
            except ValueError as e:
                self._repondre(400, {"erreur": str(e)})
            except voix.ErreurVoix as e:
                self._repondre(502 if voix.configuree() else 503, {"erreur": str(e)})
        elif path == "/mo/call":
            # Mo au téléphone : une adresse signée pour une conversation, la clé ElevenLabs reste ici.
            try:
                self._repondre(200, mo.url_signee())
            except mo.ErreurMo as e:
                self._repondre(502 if mo.configure() else 503, {"erreur": str(e)})
        elif path == "/account":
            self._repondre(200, {"configure": compte.configure(), "connecte": compte.connecte(self._id_session()),
                                 "mobile": bool(compte.redirect_mobile())})
        elif path == "/account/mobile/login":
            try:
                id_session, adresse = compte.url_connexion(None, compte.RETOUR_MOBILE, q.get("defi", ""))
                self._rediriger(adresse, id_session)
            except compte.ErreurCompte:
                self._rediriger(compte.RETOUR_MOBILE + "?error=unavailable")
        elif path == "/account/login":
            try:
                id_session, adresse = compte.url_connexion(self._id_session(), q.get("retour"))
                self._rediriger(adresse, id_session)
            except compte.ErreurCompte as e:
                self._rediriger("/spyglass?erreur=" + urllib.parse.quote(str(e)))
        elif url.path == "/callback":
            try:
                if q.get("error"):
                    raise compte.ErreurCompte("connexion refusée sur Deezer")
                compte.rappel(self._id_session(), q.get("code", ""), q.get("state", ""))
                # Départ anticipé (comme le mix d'Eugene) : les favoris se lisent et s'analysent pendant que la page s'ouvre.
                threading.Thread(target=prechauffer, args=(self._id_session(),), daemon=True).start()
                self._rediriger(compte.retour_apres(self._id_session()) or "/spyglass")
            except compte.ErreurCompte as e:
                self._rediriger(compte.RETOUR_MOBILE + "?error=denied" if compte.retour_mobile_en_attente(self._id_session())
                                else "/spyglass?erreur=" + urllib.parse.quote(str(e)))
        elif path.startswith("/spyglass/"):
            f = _fouilles.get(path.rsplit("/", 1)[1])
            if not f or f["session"] != self._id_session():
                self._repondre(404, {"erreur": "fouille inconnue"})
            else:
                self._repondre(200, {k: v for k, v in dict(f).items() if k != "session"})
        else:
            self._repondre(404, {"erreur": "route inconnue"})

    def _post(self):
        path = "/feedback" if self.path == "/retour" else LEGACY_ROUTES.get(self.path, self.path)
        route, route_compte = ROUTES.get(path), ROUTES_COMPTE.get(path)
        mobile = path == "/account/mobile"
        if not route and not route_compte and not mobile:
            return self._repondre(404, {"erreur": "route inconnue"})
        try:
            longueur = int(self.headers.get("Content-Length", 0))
            if mobile and not 0 < longueur <= 1024:
                return self._repondre(400, {"erreur": "demande mobile invalide"})
            corps = json.loads(self.rfile.read(longueur) or b"{}")
            if not isinstance(corps, dict):
                return self._repondre(400, {"erreur": "le corps doit être un objet JSON"})
            if mobile:
                return self._repondre(200, compte.session_mobile(corps.get("code"), corps.get("verificateur")))
            self._repondre(200, route(corps) if route else route_compte(corps, self._id_session()))
        except compte.ErreurCompte as e:
            self._repondre(401, {"erreur": str(e), "reconnecter": True})
        except (ValueError, KeyError, TypeError) as e:
            self._repondre(400, {"erreur": f"{type(e).__name__}: {e}"})
        except deezer.ErreurDeezer as e:
            self._repondre(502, {"erreur": str(e)})


if __name__ == "__main__":
    a = argparse.ArgumentParser()
    a.add_argument("--port", type=int, default=8787)
    a.add_argument("--bind", default="0.0.0.0")
    a.add_argument("--public-demo", action="store_true", help="enable the VPS demo route and request limits")
    a.add_argument("--base", type=int, help="analyse les N premiers titres du classement Deezer pour la base, puis quitte")
    args = a.parse_args()
    if args.base:
        print(f"base : {construire_base(args.base)} titres analysés")
    else:
        print(f"{donnees.recalculer()} morceaux du jeu de données remis aux règles du moment")
        print(f"Moteur Keymotion sur http://{args.bind}:{args.port} (base : {len(base())} titres)")
        if args.public_demo:
            from .public_demo import public_api

            handler = public_api(Api)
        else:
            handler = Api
        ThreadingHTTPServer((args.bind, args.port), handler).serve_forever()
