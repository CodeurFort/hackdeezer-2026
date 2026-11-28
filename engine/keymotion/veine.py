"""Ta veine, et les titres d'artistes émergents qui la partagent.

Ta veine = les traits du squelette que tes morceaux ont plus souvent que la base de comparaison,
au point que le hasard l'expliquerait mal. On ne garde que ce qui est mesuré.
"""
import math
from statistics import median

from .deezer import nom_simple
from .squelette import TRAITS


def mesurable(s, trait):
    return s.get(TRAITS[trait][0]) is not None


def frequences(base):
    """La part de chaque trait dans la base, parmi les titres où sa couche est mesurée (lissée)."""
    freq = {}
    for t in TRAITS:
        mesures = [s for s in base if mesurable(s, t)]
        freq[t] = (sum(t in s["traits"] for s in mesures) + 1) / (len(mesures) + 2)
    return freq


def hasard(k, n, p):
    """La probabilité qu'au moins k titres sur n aient le trait par hasard, s'il est présent dans une part p des titres."""
    return sum(math.comb(n, i) * p ** i * (1 - p) ** (n - i) for i in range(k, n + 1))


def veine(seeds, freq, seuil=0.2):
    traits = []
    for t, (couche, phrase) in TRAITS.items():
        mesures = [s for s in seeds if mesurable(s, t)]
        chez = [s["id"] for s in mesures if t in s["traits"]]
        n, k = len(mesures), len(chez)
        if k < 2 or k < n / 2:
            continue
        p = hasard(k, n, freq[t])
        if p <= seuil:
            traits.append({"trait": t, "couche": couche, "phrase": phrase, "chez": chez, "part": f"{k} sur {n}",
                           "base": round(freq[t], 2), "hasard": round(p, 3),
                           "poids": round(min(3.0, -math.log10(max(p, 1e-6))), 2)})
    return sorted(traits, key=lambda v: v["hasard"])


def _mediane(valeurs):
    valeurs = [v for v in valeurs if v is not None]
    return median(valeurs) if valeurs else None


def profil(seeds):
    return {
        "tempo": _mediane([s["tempo"]["ressenti"] if s["tempo"] else None for s in seeds]),
        "air": _mediane([s["rythme"]["air"] if s["rythme"] else None for s in seeds]),
        "contretemps": _mediane([s["rythme"]["contretemps"] if s["rythme"] else None for s in seeds]),
    }


def proximite(s, prof):
    """De 0 (loin) à 1 (pareil) sur le tempo ressenti, l'air et les contretemps."""
    ecarts = []
    if prof["tempo"] and s["tempo"]:
        ecarts.append(abs(math.log2(s["tempo"]["ressenti"] / prof["tempo"])) / 0.5)
    if prof["air"] is not None and s["rythme"]:
        ecarts.append(abs(s["rythme"]["air"] - prof["air"]) / 0.3)
    if prof["contretemps"] is not None and s["rythme"] and s["rythme"]["contretemps"] is not None:
        ecarts.append(abs(s["rythme"]["contretemps"] - prof["contretemps"]) / 0.3)
    return max(0.0, 1 - sum(ecarts) / len(ecarts)) if ecarts else 0.0


# --- Les priorités de l'auditeur : ce qu'il veut retrouver, couche par couche --
#
# L'auditeur classe les couches dans l'appli ; l'appli en tire des poids dont la somme vaut 1
# (par exemple rythme 0,75 et basse 0,25). Chaque candidat reçoit une ressemblance de 0 à 1 par couche,
# et son score est la somme pondérée de ces ressemblances.

COUCHES = ("gamme", "harmonie", "basse", "rythme", "tempo")  # dans l'ordre de la marque ; la mélodie n'est pas mesurée
NEUTRE = 0.5  # une couche non mesurée n'est ni ressemblante ni différente


def lire_poids(poids):
    """Valide et normalise les poids envoyés par l'appli : couches connues, positifs, somme ramenée à 1.
    Rien (ou que des zéros) veut dire « pas de priorités » : on garde le choix par la veine."""
    if not poids:
        return None
    if not isinstance(poids, dict):
        raise ValueError("poids : un objet {couche: nombre} est attendu")
    inconnues = set(poids) - set(COUCHES)
    if inconnues:
        raise ValueError(f"poids : couches inconnues {sorted(inconnues)}, possibles : {list(COUCHES)}")
    valeurs = {c: float(v) for c, v in poids.items()}
    if any(v < 0 for v in valeurs.values()):
        raise ValueError("poids : pas de valeur négative")
    total = sum(valeurs.values())
    if total <= 0:
        return None
    return {c: v / total for c, v in valeurs.items() if v > 0}


def _proche(a, b, echelle):
    """1 si a = b, 0 à partir d'un écart de `echelle`."""
    return max(0.0, 1 - abs(a - b) / echelle)


def _moyenne(valeurs):
    valeurs = [v for v in valeurs if v is not None]
    return sum(valeurs) / len(valeurs) if valeurs else None


def _mesures(s, couche, cles):
    m = s.get(couche) or {}
    return {k: m[k] for k in cles if m.get(k) is not None}


def _part_des_traits(c, ve, couche):
    """La part du poids de ta veine, dans cette couche, que le candidat partage ; None si ta veine n'y a rien."""
    dans = [v for v in ve if v["couche"] == couche]
    if not dans:
        return None
    return sum(v["poids"] for v in dans if v["trait"] in c["traits"]) / sum(v["poids"] for v in dans)


def _continu(c, seeds, couche, echelles):
    """Ressemblance des mesures chiffrées d'une couche avec la médiane de tes titres."""
    cand = _mesures(c, couche, echelles)
    proches = []
    for k, echelle in echelles.items():
        ref = _mediane([_mesures(s, couche, echelles).get(k) for s in seeds])
        if k in cand and ref is not None:
            proches.append(_proche(cand[k], ref, echelle))
    return _moyenne(proches)


def similarites(c, seeds, ve, prof):
    """De 0 (rien à voir) à 1 (pareil), couche par couche ; None quand la couche n'est pas mesurée."""
    sim = {}
    # Gamme : la part de tes titres qui ont la même couleur (majeur ou mineur).
    modes = [s["gamme"]["mode"] for s in seeds if s.get("gamme") and s["gamme"].get("mode")]
    mode = (c.get("gamme") or {}).get("mode")
    sim["gamme"] = sum(m == mode for m in modes) / len(modes) if mode and modes else None
    # Harmonie : les suites de ta veine, plus la part d'accords enrichis et la vitesse des changements d'accords.
    rh_c = (c.get("harmonie") or {}).get("rythme_harmonique")
    rh_ref = _mediane([(s.get("harmonie") or {}).get("rythme_harmonique") for s in seeds])
    rythme_harmonique = _proche(math.log2(rh_c), math.log2(rh_ref), 1.0) if rh_c and rh_ref else None
    sim["harmonie"] = _moyenne([_part_des_traits(c, ve, "harmonie"),
                                _continu(c, seeds, "harmonie", {"enrichis": 0.3}), rythme_harmonique])
    # Basse : les traits de ta veine (descend, monte, saute), plus la façon dont elle se déplace.
    sim["basse"] = _moyenne([_part_des_traits(c, ve, "basse"),
                             _continu(c, seeds, "basse", {"conjoints": 0.3, "sauts": 0.3, "chromatisme": 0.3})])
    # Rythme : où frappent le kick, la caisse claire et le charleston, les contretemps, l'air.
    sim["rythme"] = _continu(c, seeds, "rythme", {"kick": 0.3, "caisse": 0.3, "charleston": 0.3,
                                                  "contretemps": 0.3, "air": 0.3})
    # Tempo : le tempo ressenti, en rapport (80 contre 100 est aussi loin que 120 contre 150).
    t = (c.get("tempo") or {}).get("ressenti")
    sim["tempo"] = _proche(math.log2(t), math.log2(prof["tempo"]), 0.5) if t and prof["tempo"] else None
    return sim


def score_pondere(sim, poids):
    return sum(p * (NEUTRE if sim.get(c) is None else sim[c]) for c, p in poids.items())


PHRASES_COUCHE = {  # pour dire une ressemblance chiffrée, quand aucun trait de ta veine ne la porte
    "gamme": "La même couleur ({mode}) que tes titres",
    "harmonie": "Des accords qui changent au même rythme que dans tes titres",
    "basse": "Une basse qui se déplace comme dans tes titres",
    "rythme": "Une batterie qui frappe aux mêmes endroits que dans tes titres",
    "tempo": "Un tempo ressenti proche du tien ({cand:.0f} contre {ref:.0f})",
}


# --- Les réglages : « garde cette basse, essaie plus lent » -----------------

def lire_commande(texte):
    """Une phrase de l'auditeur → des réglages. Version à règles ; une IA pourra remplir le même format."""
    t = texte.lower()
    r = {"garder": [], "tempo": None, "air": None}
    if any(m in t for m in ("garde", "même", "meme", "pareil", "conserve")):
        for couche, mots in {"basse": ("basse",), "harmonie": ("accord", "harmonie"),
                             "rythme": ("rythme", "batterie", "groove"), "gamme": ("couleur", "ambiance")}.items():
            if any(m in t for m in mots):
                r["garder"].append(couche)
    if any(m in t for m in ("plus lent", "moins rapide", "ralenti", "plus calme", "plus doux")):
        r["tempo"] = "plus_lent"
    elif any(m in t for m in ("plus rapide", "plus vite", "accélère", "accelere", "plus énergique")):
        r["tempo"] = "plus_rapide"
    if any(m in t for m in ("aéré", "aere", "plus d'espace", "plus léger", "plus leger")):
        r["air"] = "plus_aere"
    elif any(m in t for m in ("plus dense", "plus plein", "plus chargé", "plus charge")):
        r["air"] = "plus_dense"
    return r


def appliquer(candidats, ve, prof, reglages):
    """Filtre les candidats ; un réglage qui ne laisserait pas 2 titres est signalé et relâché."""
    filtres = []
    for couche in reglages.get("garder", []):
        trait = next((v["trait"] for v in ve if v["couche"] == couche), None)
        if trait:
            filtres.append((f"garder : {TRAITS[trait][1]}", lambda c, t=trait: t in c["traits"]))
        else:
            filtres.append((f"garder la {couche} : rien de distinctif à garder dans ta veine", None))
    if reglages.get("tempo") and prof["tempo"]:
        sens = 0.9 if reglages["tempo"] == "plus_lent" else 1.1
        cible = prof["tempo"] * sens
        filtres.append((f"{'plus lent' if sens < 1 else 'plus rapide'} (tempo ressenti {'≤' if sens < 1 else '≥'} {cible:.0f})",
                        lambda c, cible=cible, sens=sens: c["tempo"] is not None and (c["tempo"]["ressenti"] - cible) * (1 if sens > 1 else -1) >= 0))
    if reglages.get("air") and prof["air"] is not None:
        sens = 1 if reglages["air"] == "plus_aere" else -1
        filtres.append((f"{'plus aéré' if sens > 0 else 'plus dense'}",
                        lambda c, sens=sens: c["rythme"] is not None and (c["rythme"]["air"] - prof["air"]) * sens >= 0.08))
    notes = []
    for nom, garde in filtres:
        if garde is None:
            notes.append({"reglage": nom, "tenu": False})
            continue
        restants = [c for c in candidats if garde(c)]
        tenu = len(restants) >= 2
        notes.append({"reglage": nom, "tenu": tenu})
        if tenu:
            candidats = restants
    return candidats, notes


# --- La playlist de 5 titres ------------------------------------------------

def raisons(c, communs, seeds, prof, aimes=(), poids=None, sim=None):
    """Ce que le titre partage avec tes morceaux, en mots simples ; uniquement ce qui est mesuré.
    L'exemple cité est de préférence un titre de la playlist, pour que l'auditeur puisse comparer.
    Avec des priorités, les couches que l'auditeur a mises en haut passent en premier."""
    titres = {s["id"]: s.get("titre", "") for s in seeds}
    phrases = []
    ordre = (lambda v: -v["poids"]) if not poids else (lambda v: (-poids.get(v["couche"], 0), -v["poids"]))
    for v in sorted(communs, key=ordre)[:3]:
        p = v["phrase"]
        exemple = next((i for i in v["chez"] if i in aimes), v["chez"][0])
        phrases.append(f"{p[0].upper()}{p[1:]}, comme dans « {titres[exemple]} »")
    if poids and sim:
        # Une couche prioritaire très ressemblante, sans trait de ta veine pour le dire : on la dit en chiffres.
        dites = {v["couche"] for v in communs}
        for couche in sorted(poids, key=lambda k: -poids[k]):
            if len(phrases) >= 3:
                break
            if couche in dites or sim.get(couche) is None or sim[couche] < 0.75:
                continue
            if couche == "tempo":
                phrases.append(PHRASES_COUCHE["tempo"].format(cand=c["tempo"]["ressenti"], ref=prof["tempo"]))
            elif couche == "gamme":
                phrases.append(PHRASES_COUCHE["gamme"].format(mode=c["gamme"]["mode"]))
            else:
                phrases.append(PHRASES_COUCHE[couche])
    if not phrases and prof["tempo"] and c["tempo"]:
        phrases.append(f"Un tempo ressenti proche du tien ({c['tempo']['ressenti']:.0f} contre {prof['tempo']:.0f})")
    return phrases


def playlist(seeds, candidats, base, reglages=None, n_aimes=3, n_emergents=2, poids=None):
    """Sans poids : le score est la veine partagée plus la proximité. Avec des poids (somme 1, voir lire_poids) :
    le score est la ressemblance pondérée couche par couche, dans l'ordre choisi par l'auditeur."""
    poids = lire_poids(poids)
    ve = veine(seeds, frequences(base))
    prof = profil(seeds)
    porte = {s["id"]: sum(v["poids"] for v in ve if s["id"] in v["chez"]) for s in seeds}
    aimes = sorted(seeds, key=lambda s: -porte[s["id"]])[:n_aimes]
    retenus, notes = appliquer(candidats, ve, prof, reglages or {})
    classes = []
    for c in retenus:
        communs = [v for v in ve if v["trait"] in c["traits"]]
        sim = similarites(c, seeds, ve, prof)
        if poids:
            score = score_pondere(sim, poids)
        else:
            score = sum(v["poids"] for v in communs) + proximite(c, prof)
        classes.append((score, communs, sim, c))
    classes.sort(key=lambda x: -x[0])
    emergents, artistes = [], set()
    ids_aimes = [s["id"] for s in aimes]
    for score, communs, sim, c in classes:
        if nom_simple(c["artiste"]["nom"]) in artistes:
            continue
        artistes.add(nom_simple(c["artiste"]["nom"]))
        emergents.append({"id": c["id"], "score": round(score, 2),
                          "similarites": {k: None if v is None else round(v, 2) for k, v in sim.items()},
                          "raisons": raisons(c, communs, seeds, prof, ids_aimes, poids, sim)})
        if len(emergents) == n_emergents:
            break
    return {"veine": ve, "profil": prof, "aimes": ids_aimes, "emergents": emergents, "reglages": notes,
            "poids": poids}


def paires_test(seeds, candidats, base, n=3):
    """Pour le test d'écoute : deux titres proches en tempo et en densité, dont un seul a le trait de ta veine."""
    ve = veine(seeds, frequences(base))
    prof = profil(seeds)
    paires = []
    for v in ve[:n]:
        mesures = sorted((c for c in candidats if mesurable(c, v["trait"])), key=lambda c: -proximite(c, prof))
        avec = next((c for c in mesures if v["trait"] in c["traits"]), None)
        sans = next((c for c in mesures if v["trait"] not in c["traits"]
                     and avec and nom_simple(c["artiste"]["nom"]) != nom_simple(avec["artiste"]["nom"])), None)
        if avec and sans:
            paires.append({"trait": v["trait"], "phrase": v["phrase"], "avec": avec["id"], "sans": sans["id"],
                           "proximite": [round(proximite(avec, prof), 2), round(proximite(sans, prof), 2)]})
    return {"veine": ve, "paires": paires}
