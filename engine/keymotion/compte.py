"""Le compte Deezer de l'auditeur, pour la Spyglass : la connexion, les jetons, et ses titres favoris.

La connexion suit le kit de l'événement : Authorization Code + PKCE, scope `all`. Vite garde le retour
local ; le téléphone nécessite un retour HTTPS enregistré chez Deezer. Le moteur seul parle à Deezer.
L'identifiant de l'appli Deezer est lu dans l'environnement (DEEZER_CLIENT_ID), jamais écrit dans le dépôt.
"""
import base64
import hashlib
import http.client
import json
import os
import re
import secrets
import threading
import time
import urllib.error
import urllib.parse
import urllib.request

AUTORISATION = "https://oauth.deezer.com/authorize"
JETON = "https://oauth.deezer.com/token"
PIPE = "https://pipe.deezer.com/api"
RETOUR = "http://localhost:3000/callback"
RETOUR_MOBILE = "keymotion://deezer-return"
COOKIE = "keymotion_session"
DUREE_S = 12 * 3600  # une session vit une demi-journée : le temps d'une démo

FAVORIS = "query MesFavoris { me { favorites { estimatedTracksCount rawTracks { id favoritedAt } } } }"
# Écrire la playlist dans le compte (vérifié sur le compte de l'équipe le 28 novembre, par Maxence) :
# createPlaylist crée la playlist vide, addTracksToPlaylist y met les titres dans l'ordre donné.
CREER = "mutation Creer($input: PlaylistCreateMutationInput!) { createPlaylist(input: $input) { playlist { id } } }"
AJOUTER = "mutation Ajouter($input: PlaylistAddTracksMutationInput!) { addTracksToPlaylist(input: $input) { __typename } }"

_sessions = {}
_verrou = threading.Lock()


class ErreurCompte(Exception):
    """Une connexion absente, refusée ou expirée : l'appli propose de se reconnecter."""


def configure():
    return bool(os.environ.get("DEEZER_CLIENT_ID"))


def _identifiant():
    if not configure():
        raise ErreurCompte("le moteur a été lancé sans DEEZER_CLIENT_ID, l'identifiant de l'appli Deezer")
    return os.environ["DEEZER_CLIENT_ID"]


def _session(id_session, creer=False):
    """La session de ce navigateur ; une session expirée est oubliée."""
    with _verrou:
        maintenant = time.time()
        for k in [k for k, s in _sessions.items() if s["echeance"] < maintenant]:
            del _sessions[k]
        s = _sessions.get(id_session or "")
        if s is None and creer:
            nouvel_id = secrets.token_urlsafe(24)
            s = _sessions[nouvel_id] = {"id": nouvel_id, "echeance": maintenant + DUREE_S}
        return s


def defi(verificateur):
    """Le défi PKCE (S256) : l'empreinte SHA-256 du vérificateur, en base64url sans remplissage (RFC 7636)."""
    return base64.urlsafe_b64encode(hashlib.sha256(verificateur.encode()).digest()).rstrip(b"=").decode()


def redirect_mobile():
    adresse = os.environ.get("DEEZER_MOBILE_REDIRECT_URI", "")
    try:
        u = urllib.parse.urlsplit(adresse)
    except ValueError:
        return None
    if u.scheme == "https" and u.hostname and not u.username and not u.query and not u.fragment:
        return adresse
    return None


def retour_permis(adresse):
    """L'appli mobile (Expo) demande à revenir chez elle après la connexion, avec l'identifiant de session dans l'adresse :
    seulement vers l'appli elle-même (keymotion://, exp://) ou cet ordinateur (Expo dans le navigateur), jamais ailleurs."""
    u = urllib.parse.urlsplit(adresse or "")
    if u.scheme in ("keymotion", "exp", "exps"):
        return True
    return u.scheme in ("http", "https") and u.hostname in ("localhost", "127.0.0.1")


def url_connexion(id_session, retour=None, defi_mobile=None):
    """Ouvre ou reprend la session, et renvoie (son identifiant, l'adresse de connexion Deezer).
    `retour` : où renvoyer l'auditeur une fois connecté, avec sa session (l'appli mobile) ; sinon la page Spyglass."""
    if defi_mobile is not None:
        rappel_mobile = redirect_mobile()
        if not rappel_mobile:
            raise ErreurCompte("le retour Deezer mobile n'est pas configuré")
        if retour != RETOUR_MOBILE or not re.fullmatch(r"[A-Za-z0-9_-]{43}", defi_mobile):
            raise ErreurCompte("demande mobile invalide")
        id_session = None  # Never promote a browser session into a phone session.
    elif retour == RETOUR_MOBILE or (retour is not None and not retour_permis(retour)):
        raise ErreurCompte("adresse de retour refusée")
    client_id = _identifiant()
    s = _session(id_session, creer=True)
    s["retour"] = retour
    s["redirect_uri"] = rappel_mobile if defi_mobile is not None else RETOUR
    s["defi_mobile"] = defi_mobile
    s["verificateur"], s["etat"], s["attente_jusqua"] = secrets.token_urlsafe(48), secrets.token_urlsafe(16), time.time() + 600
    s.pop("jetons", None)
    q = {"client_id": client_id, "response_type": "code", "scope": "all", "redirect_uri": s["redirect_uri"],
         "state": s["etat"], "code_challenge": defi(s["verificateur"]), "code_challenge_method": "S256"}
    return s["id"], AUTORISATION + "?" + urllib.parse.urlencode(q)


# Coupure, délai dépassé, réponse tronquée ou illisible : la même famille que dans deezer.py.
PANNES = (OSError, http.client.HTTPException, ValueError)


def _poster(url, corps, jeton=None):
    entetes = {"Content-Type": "application/json", "Accept": "application/json"}
    if jeton:
        entetes["Authorization"] = f"Bearer {jeton}"
    req = urllib.request.Request(url, data=json.dumps(corps).encode(), headers=entetes, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            return r.status, json.load(r)
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read() or b"{}")
        except PANNES:
            return e.code, {}
    except PANNES as e:
        raise ErreurCompte(f"Deezer ne répond pas ({type(e).__name__})") from None


def _accepter(s, statut, d):
    try:
        duree = float(d.get("expires_in") or 0)
    except (TypeError, ValueError):
        duree = 0
    if statut != 200 or not d.get("access_token") or duree <= 0:
        s.pop("jetons", None)
        raise ErreurCompte("Deezer a refusé la connexion")
    ancien = (s.get("jetons") or {}).get("renouvellement")
    s["jetons"] = {"acces": d["access_token"], "renouvellement": d.get("refresh_token") or ancien, "expire": time.time() + duree}


def rappel(id_session, code, etat):
    """Le retour de Deezer : vérifie l'état (à usage unique), puis échange le code contre les jetons."""
    s = _session(id_session)
    if not s or not s.get("etat") or not code or not etat:
        raise ErreurCompte("retour de connexion inattendu")
    attendu, verificateur, limite = s.pop("etat"), s.pop("verificateur", ""), s.pop("attente_jusqua", 0)
    if not secrets.compare_digest(etat, attendu) or limite < time.time():
        raise ErreurCompte("retour de connexion invalide ou expiré")
    statut, d = _poster(JETON, {"grant_type": "authorization_code", "client_id": _identifiant(), "code": code,
                                "code_verifier": verificateur, "redirect_uri": s["redirect_uri"]})
    _accepter(s, statut, d)


def retour_apres(id_session):
    """L'adresse où renvoyer l'auditeur après la connexion, sa session ajoutée ; None pour la page Spyglass."""
    s = _session(id_session)
    retour = s.pop("retour", None) if s else None
    if not retour:
        return None
    if s.get("defi_mobile"):
        code = secrets.token_urlsafe(24)
        s["remise_mobile"] = (code, time.time() + 60)
        return RETOUR_MOBILE + "?" + urllib.parse.urlencode({"code": code})
    return retour + ("&" if "?" in retour else "?") + urllib.parse.urlencode({"session": s["id"]})


def session_mobile(code, verificateur):
    """The app must prove it started this login before it receives the session."""
    if not (isinstance(code, str) and re.fullmatch(r"[A-Za-z0-9_-]{32}", code)
            and isinstance(verificateur, str) and re.fullmatch(r"[a-f0-9]{64}", verificateur)):
        raise ErreurCompte("remise de session invalide")
    preuve = defi(verificateur)
    with _verrou:
        maintenant = time.time()
        for s in _sessions.values():
            remise = s.get("remise_mobile")
            if (remise and remise[1] > maintenant and s["echeance"] > maintenant and s.get("jetons")
                    and secrets.compare_digest(remise[0], code) and secrets.compare_digest(s["defi_mobile"], preuve)):
                del s["remise_mobile"]
                return {"session": s["id"]}
    raise ErreurCompte("remise de session invalide ou expirée")


def connecte(id_session):
    s = _session(id_session)
    return bool(s and s.get("jetons"))


def retour_mobile_en_attente(id_session):
    s = _session(id_session)
    return bool(s and s.get("retour") == RETOUR_MOBILE)


def _jeton(s):
    j = s.get("jetons")
    if not j:
        raise ErreurCompte("pas connecté à Deezer")
    if j["expire"] <= time.time() + 30:
        if not j.get("renouvellement"):
            s.pop("jetons", None)
            raise ErreurCompte("la connexion Deezer a expiré")
        statut, d = _poster(JETON, {"grant_type": "refresh_token", "client_id": _identifiant(), "refresh_token": j["renouvellement"]})
        _accepter(s, statut, d)
    return s["jetons"]["acces"]


def pipe(id_session, requete, variables=None):
    """Une requête GraphQL à Pipe, avec le jeton de l'auditeur. Une réponse 200 peut porter des erreurs : on les lit."""
    s = _session(id_session)
    if not s:
        raise ErreurCompte("pas connecté à Deezer")
    statut, d = _poster(PIPE, {"query": requete, **({"variables": variables} if variables else {})}, _jeton(s))
    if statut == 401:
        s.pop("jetons", None)
        raise ErreurCompte("la connexion Deezer a expiré")
    if statut != 200 or d.get("errors"):
        detail = (d.get("errors") or [{}])[0].get("message", "") if d.get("errors") else ""
        raise ErreurCompte(f"Pipe a répondu {statut}" + (f" : {detail[:120]}" if detail else ""))
    return d.get("data") or {}


def favoris(id_session, n=40):
    """Les n titres favoris les plus récents (identifiants Deezer, sans doublon), leur nombre total estimé,
    et `tous` : tous les favoris lus, pour ne pas proposer à l'auditeur ce qu'il aime déjà."""
    f = ((pipe(id_session, FAVORIS).get("me") or {}).get("favorites") or {})
    bruts = sorted((t for t in f.get("rawTracks") or [] if t and t.get("id")),
                   key=lambda t: str(t.get("favoritedAt") or ""), reverse=True)
    tous = []
    for t in bruts:
        try:
            tous.append(int(t["id"]))
        except (TypeError, ValueError):
            continue
    tous = list(dict.fromkeys(tous))
    return {"ids": tous[:n], "tous": tous, "total": f.get("estimatedTracksCount") or len(bruts)}


def creer_playlist(id_session, titre, description, ids):
    """Crée la playlist dans le compte Deezer de l'auditeur, avec ces titres dans cet ordre.
    Renvoie {"id", "lien"}. Chaque appel crée une nouvelle playlist : c'est à l'appli de ne pas l'appeler deux fois."""
    ids = [str(int(i)) for i in ids]  # des identifiants de titres Deezer, en texte
    if not ids:
        raise ValueError("il faut au moins un titre dans ids")
    cree = pipe(id_session, CREER, {"input": {"title": str(titre)[:100], "description": str(description or "")[:500],
                                              "isPrivate": False, "isCollaborative": False}})
    id_playlist = str(((cree.get("createPlaylist") or {}).get("playlist") or {}).get("id") or "")
    if not id_playlist:
        raise ErreurCompte("Deezer n'a pas créé la playlist")
    ajout = pipe(id_session, AJOUTER, {"input": {"playlistId": id_playlist, "trackIds": ids}})
    if "Error" in ((ajout.get("addTracksToPlaylist") or {}).get("__typename") or ""):
        # La playlist existe mais reste vide : on le dit, avec son lien pour la supprimer à la main.
        raise ErreurCompte(f"Deezer a créé la playlist {id_playlist} mais refusé ses titres")
    return {"id": id_playlist, "lien": f"https://www.deezer.com/playlist/{id_playlist}"}


def deconnecter(id_session):
    with _verrou:
        _sessions.pop(id_session or "", None)
