"""Ta veine, et les titres d'artistes émergents qui la partagent.

Ta veine = les traits du squelette que tes morceaux ont plus souvent que la base de comparaison,
au point que le hasard l'expliquerait mal. On ne garde que ce qui est mesuré.
"""
import math
from statistics import median

from .deezer import nom_simple
from .squelette import TRAITS, phrase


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


def veine(seeds, freq, seuil=0.2, langue="fr"):
    traits = []
    for t, (couche, _) in TRAITS.items():
        mesures = [s for s in seeds if mesurable(s, t)]
        chez = [s["id"] for s in mesures if t in s["traits"]]
        n, k = len(mesures), len(chez)
        if k < 2 or k < n / 2:
            continue
        p = hasard(k, n, freq[t])
        if p <= seuil:
            traits.append({"trait": t, "couche": couche, "phrase": phrase(t, langue), "chez": chez, "part": f"{k} sur {n}",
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


# --- Les réglages : « garde cette basse, essaie plus lent » -----------------

def lire_commande(texte):
    """Une phrase de l'auditeur → des réglages. Version à règles ; une IA pourra remplir le même format."""
    t = texte.lower()
    r = {"garder": [], "tempo": None, "air": None}
    if any(m in t for m in ("garde", "même", "meme", "pareil", "conserve", "keep", "same", "stay")):
        for couche, mots in {"basse": ("basse", "bass"), "harmonie": ("accord", "harmonie", "chord", "harmony"),
                             "rythme": ("rythme", "batterie", "groove", "rhythm", "drum"),
                             "gamme": ("couleur", "ambiance", "colour", "color", "mood")}.items():
            if any(m in t for m in mots):
                r["garder"].append(couche)
    if any(m in t for m in ("plus lent", "moins rapide", "ralenti", "plus calme", "plus doux",
                            "slower", "calmer", "softer", "more chill", "slow down")):
        r["tempo"] = "plus_lent"
    elif any(m in t for m in ("plus rapide", "plus vite", "accélère", "accelere", "plus énergique",
                              "faster", "quicker", "speed up", "more energy", "upbeat")):
        r["tempo"] = "plus_rapide"
    if any(m in t for m in ("aéré", "aere", "plus d'espace", "plus léger", "plus leger",
                            "airier", "more space", "lighter", "more room")):
        r["air"] = "plus_aere"
    elif any(m in t for m in ("plus dense", "plus plein", "plus chargé", "plus charge", "denser", "fuller", "busier")):
        r["air"] = "plus_dense"
    return r


COUCHES_EN = {"basse": "bass", "harmonie": "harmony", "rythme": "rhythm", "gamme": "colour", "tempo": "tempo"}


def appliquer(candidats, ve, prof, reglages, langue="fr"):
    """Filtre les candidats ; un réglage qui ne laisserait pas 2 titres est signalé et relâché."""
    en = langue == "en"
    filtres = []
    for couche in reglages.get("garder", []):
        trait = next((v["trait"] for v in ve if v["couche"] == couche), None)
        if trait:
            filtres.append((f"{'keep' if en else 'garder'} : {phrase(trait, langue)}", lambda c, t=trait: t in c["traits"]))
        else:
            filtres.append((f"keep the {COUCHES_EN.get(couche, couche)}: nothing distinctive to keep in your vein" if en
                            else f"garder la {couche} : rien de distinctif à garder dans ta veine", None))
    if reglages.get("tempo") and prof["tempo"]:
        sens = 0.9 if reglages["tempo"] == "plus_lent" else 1.1
        cible = prof["tempo"] * sens
        nom = ('slower' if sens < 1 else 'faster') if en else ('plus lent' if sens < 1 else 'plus rapide')
        filtres.append((f"{nom} ({'felt tempo' if en else 'tempo ressenti'} {'≤' if sens < 1 else '≥'} {cible:.0f})",
                        lambda c, cible=cible, sens=sens: c["tempo"] is not None and (c["tempo"]["ressenti"] - cible) * (1 if sens > 1 else -1) >= 0))
    if reglages.get("air") and prof["air"] is not None:
        sens = 1 if reglages["air"] == "plus_aere" else -1
        filtres.append((('airier' if sens > 0 else 'denser') if en else ('plus aéré' if sens > 0 else 'plus dense'),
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

def raisons(c, communs, seeds, prof, aimes=(), langue="fr"):
    """Ce que le titre partage avec tes morceaux, en mots simples ; uniquement ce qui est mesuré.
    L'exemple cité est de préférence un titre de la playlist, pour que l'auditeur puisse comparer."""
    titres = {s["id"]: s.get("titre", "") for s in seeds}
    phrases = []
    for v in sorted(communs, key=lambda v: -v["poids"])[:3]:
        p = v["phrase"]
        exemple = next((i for i in v["chez"] if i in aimes), v["chez"][0])
        phrases.append(f"{p[0].upper()}{p[1:]}, like in “{titres[exemple]}”" if langue == "en"
                       else f"{p[0].upper()}{p[1:]}, comme dans « {titres[exemple]} »")
    if not phrases and prof["tempo"] and c["tempo"]:
        t, moi = c["tempo"]["ressenti"], prof["tempo"]
        phrases.append(f"A felt tempo close to yours ({t:.0f} vs {moi:.0f})" if langue == "en"
                       else f"Un tempo ressenti proche du tien ({t:.0f} contre {moi:.0f})")
    return phrases


def playlist(seeds, candidats, base, reglages=None, n_aimes=3, n_emergents=2, langue="fr"):
    ve = veine(seeds, frequences(base), langue=langue)
    prof = profil(seeds)
    porte = {s["id"]: sum(v["poids"] for v in ve if s["id"] in v["chez"]) for s in seeds}
    aimes = sorted(seeds, key=lambda s: -porte[s["id"]])[:n_aimes]
    retenus, notes = appliquer(candidats, ve, prof, reglages or {}, langue)
    classes = []
    for c in retenus:
        communs = [v for v in ve if v["trait"] in c["traits"]]
        classes.append((sum(v["poids"] for v in communs) + proximite(c, prof), communs, c))
    classes.sort(key=lambda x: -x[0])
    emergents, artistes = [], set()
    ids_aimes = [s["id"] for s in aimes]
    for score, communs, c in classes:
        if nom_simple(c["artiste"]["nom"]) in artistes:
            continue
        artistes.add(nom_simple(c["artiste"]["nom"]))
        emergents.append({"id": c["id"], "score": round(score, 2),
                          "raisons": raisons(c, communs, seeds, prof, ids_aimes, langue)})
        if len(emergents) == n_emergents:
            break
    return {"veine": ve, "profil": prof, "aimes": ids_aimes, "emergents": emergents, "reglages": notes}


def paires_test(seeds, candidats, base, n=3, langue="fr", origines=None):
    """Pour le test d'écoute : deux titres proches, dont un seul a le trait de ta veine.

    Le titre « sans » vient de préférence du même voisinage d'artistes que le titre « avec » (même `origine`),
    donc d'un genre proche, puis il est le plus proche en tempo ressenti, en air et en contretemps.
    """
    origines = origines or {}
    ve = veine(seeds, frequences(base), langue=langue)
    prof = profil(seeds)
    paires, entendus = [], set()  # chaque paire apporte deux titres neufs : réentendre un titre fausserait la réponse
    for v in ve[:n]:
        mesures = sorted((c for c in candidats if mesurable(c, v["trait"]) and c["id"] not in entendus),
                         key=lambda c: -proximite(c, prof))
        avec = next((c for c in mesures if v["trait"] in c["traits"]), None)
        sans_possibles = [c for c in mesures if v["trait"] not in c["traits"]
                          and avec and nom_simple(c["artiste"]["nom"]) != nom_simple(avec["artiste"]["nom"])]
        meme_voisinage = [c for c in sans_possibles if avec and origines.get(c["id"]) == origines.get(avec["id"]) is not None]
        sans = next(iter(meme_voisinage or sans_possibles), None)
        if avec and sans:
            entendus |= {avec["id"], sans["id"]}
            paires.append({"trait": v["trait"], "phrase": v["phrase"], "avec": avec["id"], "sans": sans["id"],
                           "meme_voisinage": bool(meme_voisinage),
                           "proximite": [round(proximite(avec, prof), 2), round(proximite(sans, prof), 2)]})
    return {"veine": ve, "paires": paires}
