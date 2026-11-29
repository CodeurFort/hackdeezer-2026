"""L'API du moteur Keymotion pour l'appli.

    python -m keymotion.serveur              # http://localhost:8787
    python -m keymotion.serveur --base 100   # analyse les 100 premiers titres du classement Deezer, puis quitte
    python -m keymotion.serveur --next 3187943682 1389164505   # prépare la sélection « next » (playlists Deezer), puis quitte

GET  /sante
POST /squelette    {"ids": [3135556]}                       → le squelette de chaque titre
POST /playlist     {"seeds": [ids], "commande": "garde cette basse, plus lent", "poids": {"rythme": 0.75, "basse": 0.25}}
                   → la veine et 5 titres : 3 que tu aimes + 2 d'artistes émergents, avec leurs raisons
                   (poids : facultatif ; une couche absente vaut 0 ; sans poids, chaque couche compte autant ;
                    n_emergents : 2 par défaut, de 1 à 10, classés du plus proche au moins proche)
POST /test-ecoute  {"seeds": [ids]}                          → des paires pour le test d'écoute
POST /retour       {"personne", "trait", "avec", "sans", "garde", "seeds", "similarites"} → note un essai du test
POST /similarites  {"seeds": [ids], "ids": [ids], "poids": {...}}  → la ressemblance de titres avec ces favoris
GET  /retours                                                → le bilan du test d'écoute
GET  /voix?texte=…                                         → la phrase dite par Gradium (WAV), pour présenter un artiste
GET  /artiste/<id>                                           → l'artiste (fans, photo) et ses 5 titres les plus écoutés, pour Verynext
GET  /compte                                                 → la Spyglass : le moteur est-il configuré, l'auditeur connecté ?
GET  /compte/connexion  puis  GET /callback                  → la connexion Deezer (PKCE), par le serveur de Vite sur le port 3000
POST /longue-vue   {"n_emergents": 5, "langue": "en"}        → lance la Spyglass sur les favoris ; GET /longue-vue/<id> la suit
POST /compte/playlist {"titre": "…", "description": "…", "ids": [ids]} → écrit la playlist dans le compte Deezer connecté
                   (titres dans l'ordre donné ; chaque appel crée une nouvelle playlist) → {"id", "lien"}
GET  /donnees                                                → le résumé du jeu de données
GET  /donnees/trait?nom=basse_descend&emergents=1            → les morceaux qui ont ce trait
GET  /recherche?q=…                                          → la recherche Deezer (pour la page du test)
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
from pathlib import Path
import urllib.parse
import uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from . import cache, compte, deezer, donnees, veine, voix
from .squelette import LANGUES

# 50 000 fans sur Deezer : à 100 000, Kacey Musgraves (81 981) et Lainey Wilson (58 498) passaient pour émergentes.
EMERGENT_MAX = int(os.environ.get("KEYMOTION_EMERGENT_MAX", "50000"))
N_CANDIDATS = int(os.environ.get("KEYMOTION_CANDIDATS", "16"))
_mix_en_cours = threading.BoundedSemaphore(1)


def base():
    return donnees.liste("base")


def construire_base(n):
    titres = deezer.classement(n)
    cache.squelettes(titres)
    donnees.definir_liste("base", [t["id"] for t in titres])
    return len(base())


def construire_next(ids_playlists):
    """Prépare la sélection « next » : analyse une fois tous les titres de ces playlists Deezer, et note les fans
    de leurs artistes. Ensuite `composer` les classe sans rien réécouter. Relancer la commande reprend où elle s'est arrêtée."""
    ids, connus = [], donnees.fans()
    for p in ids_playlists:
        for page in deezer.pages_playlist(p):
            titres = [t for t in page if t.get("preview")]
            fiches = []
            for a in {t["artist"]["id"] for t in titres} - set(connus):
                try:
                    fiches.append(deezer.appel(f"/artist/{a}"))
                except deezer.ErreurDeezer:
                    continue  # sans nombre de fans, cet artiste ne sera pas proposé
            donnees.noter_artistes(fiches)
            connus.update({f["id"]: f.get("nb_fan") for f in fiches})
            cache.squelettes(titres)
            ids += [t["id"] for t in titres]
            print(f"playlist {p} : {len(set(ids))} titres vus", flush=True)
    donnees.definir_liste("next", dict.fromkeys(ids))
    return len(donnees.liste("next"))


def candidats_next(titres_seeds):
    """Les titres préparés d'artistes émergents (fans connus, sous EMERGENT_MAX), hors artistes de l'auditeur
    et hors noms portés par une fiche connue. Renvoie aussi les ids de toute la sélection, pour la priorité."""
    prepares, fans = donnees.liste("next"), donnees.fans()
    exclus = {deezer.nom_simple(t["artist"]["name"]) for t in titres_seeds} | donnees.noms_celebres(EMERGENT_MAX)
    ids_seeds = {t["id"] for t in titres_seeds}
    return ([s for s in prepares if s["id"] not in ids_seeds and deezer.nom_simple(s["artiste"]["nom"]) not in exclus
             and (fans.get(s["artiste"]["id"]) or EMERGENT_MAX) < EMERGENT_MAX], {s["id"] for s in prepares})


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
    for a in artistes:
        trouves = deezer.appel("/search/artist", q=a["name"], limit=5).get("data", [])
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
    cercle1 = [deezer.proches(a) for a in sources]
    # Les proches d'artistes connus sont souvent connus : on ajoute les proches des moins suivis du premier cercle.
    moins_suivis = sorted(((a, s) for s, l in zip(sources, cercle1) for a in l if a["id"] not in exclus),
                          key=lambda x: x[0].get("nb_fan", 0))[:6]
    listes = cercle1 + [deezer.proches(a["id"]) for a, _ in moins_suivis]
    origines_listes = sources + [s for _, s in moins_suivis]
    donnees.noter_artistes([a for l in listes for a in l])  # leur nombre de fans, pour le jeu de données
    retenus = choisir_artistes(listes, titres_seeds, donnees.noms_celebres(EMERGENT_MAX))
    retenus = sans_homonyme_celebre(retenus[:N_CANDIDATS + 4])
    titres, vus, origines = [], set(), {}
    for a in retenus[:N_CANDIDATS]:
        t = titre_de(a)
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
    return dedoublonner([deezer.titre(int(i)) for i in ids])


def route_squelette(corps):
    return {"morceaux": cache.squelettes([deezer.titre(int(i)) for i in corps.get("ids", [])])}


def route_playlist(corps):
    debut = time.monotonic()
    veine.normaliser_poids(corps.get("poids"))  # vérifiés avant d'appeler Deezer : une erreur répond 400 tout de suite
    # n_emergents (2 par défaut, 10 au plus) : un client peut demander plus d'émergents, classés du plus proche
    # au moins proche, pour en tirer 2 au sort et varier la playlist sans sortir de la veine. Vérifié lui aussi avant Deezer.
    n_emergents = max(1, min(int(corps.get("n_emergents", 2)), 10))
    langue = _langue(corps)
    return composer(_seeds(corps.get("seeds")), corps, n_emergents, langue, debut)


def composer(titres, corps, n_emergents, langue, debut, connus=()):
    """La playlist 3 + n à partir de titres Deezer déjà choisis ; les favoris de la Spyglass passent aussi par ici.
    `connus` : d'autres titres que l'auditeur connaît déjà (tous ses favoris), à ne pas lui proposer parmi les préparés."""
    candidats, _ = candidats_emergents(titres)
    sq = cache.squelettes(titres + candidats)
    seeds = [sq[t["id"]] for t in titres if "erreur" not in sq[t["id"]]]
    cands = [sq[t["id"]] for t in candidats if "erreur" not in sq[t["id"]]]
    reglages = corps.get("reglages") or (veine.lire_commande(corps["commande"]) if corps.get("commande") else {})
    prepares, ids_next = candidats_next(titres + list(connus))
    prepares = [s for s in prepares if s["id"] not in {c["id"] for c in cands}]
    res = veine.playlist(seeds, cands + prepares, base(), reglages, langue=langue, poids=corps.get("poids"),
                         n_emergents=n_emergents, prioritaires=ids_next)
    par_id = {t["id"]: t for t in titres + candidats}
    for e in res["emergents"]:  # un titre préparé retenu : sa fiche Deezer du moment (lien d'extrait frais) et ses fans
        if e["id"] not in par_id:
            try:
                t = deezer.titre(e["id"])
            except deezer.ErreurDeezer:
                continue  # titre retiré de Deezer depuis la préparation : la playlist part sans lui
            t["artist"]["nb_fan"] = donnees.fans().get(t["artist"]["id"])
            par_id[e["id"]] = t
    tracks = [{**par_id[a["id"]], "emerging": False, "raisons": [], "score": a["score"], "similarites": a["similarites"]}
              for a in res["aimes"]]
    tracks += [{**par_id[e["id"]], "emerging": True, "raisons": e["raisons"], "score": e["score"],
                "similarites": e["similarites"]} for e in res["emergents"] if e["id"] in par_id]
    return {"veine": res["veine"], "profil": res["profil"], "poids": res["poids"], "reglages": res["reglages"], "tracks": tracks,
            "candidats_analyses": len(cands), "candidats_prepares": len(prepares), "base": len(base()), "duree_s": round(time.monotonic() - debut, 1)}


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
_fouilles, _verrou_fouilles = {}, threading.Lock()


def _longue_vue(fouille, id_session, corps, n_emergents, langue):
    """La Spyglass, pas à pas : chaque étape met à jour `fouille`, que l'appli lit pour montrer Mo au travail."""
    debut = time.monotonic()
    try:
        fouille.update(etape="favoris")
        fav = compte.favoris(id_session, N_FAVORIS)
        fouille["favoris_total"] = fav["total"]
        if len(fav["ids"]) < 3:
            raise ValueError("Spyglass needs at least 3 favourite songs on your Deezer account")
        titres = []
        for k, i in enumerate(fav["ids"]):
            fouille.update(etape="titres", fait=k, total=len(fav["ids"]))
            try:
                titres.append(deezer.titre(i))
            except deezer.ErreurDeezer:
                continue
            pochette = (titres[-1].get("album") or {}).get("cover_medium")
            if pochette:  # l'appli les fait défiler dans la longue-vue pendant que Mo écoute
                fouille.setdefault("pochettes", []).append(pochette)
        titres = dedoublonner([t for t in titres if t.get("preview")])
        sq = {}
        for k in range(0, len(titres), 6):
            fouille.update(etape="analyse", fait=k, total=len(titres))
            sq.update(cache.squelettes(titres[k:k + 6]))
        mesures = [sq[t["id"]] for t in titres if "erreur" not in sq.get(t["id"], {"erreur": True})]
        fouille.update(etape="veine", fait=len(mesures), total=len(titres))
        if len(mesures) < 3:
            raise ValueError("Mo could not listen to 3 of your favourite songs: Deezer has no preview for them")
        t3 = veine.trio(mesures, base())
        par_id = {t["id"]: t for t in titres}
        fouille.update(etape="exploration")
        mix = composer([par_id[i] for i in t3["ids"]], corps, n_emergents, langue, debut, connus=titres)
        fouille.update(etape="fini", resultat={**mix, "trio": t3, "favoris": {"total": fav["total"], "ecoutes": len(mesures)}})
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
ROUTES_COMPTE = {"/longue-vue": route_longue_vue, "/compte/deconnexion": route_deconnexion,
                 "/compte/playlist": route_playlist_deezer}

ROUTES = {"/squelette": route_squelette, "/playlist": route_playlist, "/test-ecoute": route_test, "/retour": route_retour,
          "/similarites": route_similarites}


class Api(BaseHTTPRequestHandler):
    def _entetes(self, code, longueur=0):
        self.send_response(code)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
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
        try:
            c = http.cookies.SimpleCookie(self.headers.get("Cookie", ""))
        except http.cookies.CookieError:
            return ""
        return c[compte.COOKIE].value if compte.COOKIE in c else ""

    def _rediriger(self, adresse, id_session=None):
        self.send_response(302)
        self.send_header("Location", adresse)
        if id_session:
            self.send_header("Set-Cookie", f"{compte.COOKIE}={id_session}; Path=/; HttpOnly; SameSite=Lax; Max-Age={compte.DUREE_S}")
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
        if url.path == "/test":
            self._page(PAGE_TEST)
        elif url.path == "/recherche" and q.get("q"):
            try:
                self._repondre(200, {"titres": deezer.appel("/search", q=q["q"][:100], limit=12).get("data", [])})
            except deezer.ErreurDeezer as e:
                self._repondre(502, {"erreur": str(e)})
        elif url.path == "/sante":
            self._repondre(200, {"ok": True, "base": len(base()), "emergent_max": EMERGENT_MAX, "voix": voix.configuree()})
        elif url.path == "/donnees":
            self._repondre(200, donnees.resume())
        elif url.path == "/donnees/trait" and q.get("nom"):
            self._repondre(200, {"morceaux": donnees.morceaux_avec(q["nom"], EMERGENT_MAX if q.get("emergents") else None)})
        elif url.path == "/retours":
            self._repondre(200, donnees.bilan_retours())
        elif url.path.startswith("/artiste/") and url.path.rsplit("/", 1)[1].isdigit():
            id_artiste = int(url.path.rsplit("/", 1)[1])
            try:
                a = deezer.appel(f"/artist/{id_artiste}")
                titres = [t for t in deezer.top(id_artiste, 5) if t.get("preview")]
                self._repondre(200, {"artiste": {k: a.get(k) for k in ("id", "name", "picture_xl", "picture_big", "nb_fan")}, "titres": titres})
            except deezer.ErreurDeezer as e:
                self._repondre(502, {"erreur": str(e)})
        elif url.path == "/voix":
            try:
                self._son(voix.dire(q.get("texte", "")))
            except ValueError as e:
                self._repondre(400, {"erreur": str(e)})
            except voix.ErreurVoix as e:
                self._repondre(502 if voix.configuree() else 503, {"erreur": str(e)})
        elif url.path == "/compte":
            self._repondre(200, {"configure": compte.configure(), "connecte": compte.connecte(self._id_session())})
        elif url.path == "/compte/connexion":
            try:
                id_session, adresse = compte.url_connexion(self._id_session())
                self._rediriger(adresse, id_session)
            except compte.ErreurCompte as e:
                self._rediriger("/spyglass?erreur=" + urllib.parse.quote(str(e)))
        elif url.path == "/callback":
            try:
                if q.get("error"):
                    raise compte.ErreurCompte("connexion refusée sur Deezer")
                compte.rappel(self._id_session(), q.get("code", ""), q.get("state", ""))
                self._rediriger("/spyglass")
            except compte.ErreurCompte as e:
                self._rediriger("/spyglass?erreur=" + urllib.parse.quote(str(e)))
        elif url.path.startswith("/longue-vue/"):
            f = _fouilles.get(url.path.rsplit("/", 1)[1])
            if not f or f["session"] != self._id_session():
                self._repondre(404, {"erreur": "fouille inconnue"})
            else:
                self._repondre(200, {k: v for k, v in dict(f).items() if k != "session"})
        else:
            self._repondre(404, {"erreur": "route inconnue"})

    def _post(self):
        route, route_compte = ROUTES.get(self.path), ROUTES_COMPTE.get(self.path)
        if not route and not route_compte:
            return self._repondre(404, {"erreur": "route inconnue"})
        try:
            corps = json.loads(self.rfile.read(int(self.headers.get("Content-Length", 0))) or b"{}")
            self._repondre(200, route(corps) if route else route_compte(corps, self._id_session()))
        except compte.ErreurCompte as e:
            self._repondre(401, {"erreur": str(e), "reconnecter": True})
        except (ValueError, KeyError, TypeError) as e:
            self._repondre(400, {"erreur": f"{type(e).__name__}: {e}"})
        except deezer.ErreurDeezer as e:
            self._repondre(502, {"erreur": str(e)})


class ApiDemo(Api):
    """Ne publie que la playlist et borne le travail sur le VPS de démo."""

    timeout = 10

    def _entetes(self, code, longueur=0):
        self.send_response(code)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Authorization, Content-Type")
        self.send_header("Access-Control-Allow-Methods", "POST, OPTIONS")
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(longueur))
        self.end_headers()

    def do_GET(self):
        self._repondre(404, {"erreur": "route inconnue"})

    def do_OPTIONS(self):
        self._entetes(204 if self.path == "/playlist" else 404)

    def _post(self):
        if self.path != "/playlist":
            return self._repondre(404, {"erreur": "route inconnue"})
        fourni = self.headers.get("Authorization", "").encode()
        attendu = f"Bearer {os.environ['KEYMOTION_DEMO_TOKEN']}".encode()
        if not secrets.compare_digest(fourni, attendu):
            return self._repondre(401, {"erreur": "accès refusé"})
        try:
            longueur = int(self.headers.get("Content-Length", "0"))
            corps = json.loads(self.rfile.read(longueur)) if 0 < longueur <= 4096 else None
            seeds = corps.get("seeds") if isinstance(corps, dict) else None
            if not isinstance(seeds, list) or not 1 <= len(seeds) <= 3 or any(type(i) is not int or i <= 0 for i in seeds):
                raise ValueError("il faut de 1 à 3 identifiants Deezer")
            installation = corps.get("installation_id")
            if installation is None:
                installation = str(uuid.uuid4())
            elif not isinstance(installation, str) or len(installation) != 36 or str(uuid.UUID(installation, version=4)) != installation:
                raise ValueError("identifiant d’installation invalide")
        except (ValueError, UnicodeError) as e:
            return self._repondre(400, {"erreur": str(e)})
        if not _mix_en_cours.acquire(blocking=False):
            return self._repondre(503, {"erreur": "un mix est déjà en cours"})
        try:
            mix = route_playlist(corps)
            self.log_message("demo mix installation=%s", installation)
            self._repondre(200, {**mix, "installation_id": installation})
        except (ValueError, KeyError, TypeError) as e:
            self._repondre(400, {"erreur": str(e)})
        except deezer.ErreurDeezer as e:
            self._repondre(502, {"erreur": str(e)})
        finally:
            _mix_en_cours.release()


if __name__ == "__main__":
    a = argparse.ArgumentParser()
    a.add_argument("--port", type=int, default=8787)
    a.add_argument("--demo", action="store_true", help="n'écoute que sur localhost et ne sert que /playlist avec un jeton")
    a.add_argument("--base", type=int, help="analyse les N premiers titres du classement Deezer pour la base, puis quitte")
    a.add_argument("--next", type=int, nargs="+", metavar="PLAYLIST",
                   help="prépare la sélection « next » : analyse les titres de ces playlists Deezer, puis quitte")
    args = a.parse_args()
    if args.next:
        print(f"next : {construire_next(args.next)} titres prêts")
    elif args.base:
        print(f"base : {construire_base(args.base)} titres analysés")
    else:
        if args.demo and not os.environ.get("KEYMOTION_DEMO_TOKEN"):
            a.error("KEYMOTION_DEMO_TOKEN est nécessaire avec --demo")
        print(f"{donnees.recalculer()} morceaux du jeu de données remis aux règles du moment")
        print(f"Moteur Keymotion sur http://localhost:{args.port} (base : {len(base())} titres)")
        ThreadingHTTPServer(("127.0.0.1" if args.demo else "0.0.0.0", args.port), ApiDemo if args.demo else Api).serve_forever()
