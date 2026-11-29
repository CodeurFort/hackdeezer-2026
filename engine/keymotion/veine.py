"""Ta veine, et les titres d'artistes émergents qui la partagent.

Ta veine = les traits du squelette que tes morceaux ont plus souvent que la base de comparaison,
au point que le hasard l'expliquerait mal. On ne garde que ce qui est mesuré.
"""
import itertools
import math
from statistics import median, pstdev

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
        "tempo": _mediane([s["tempo"]["bpm"] if s["tempo"] else None for s in seeds]),
        "air": _mediane([s["rythme"]["air"] if s["rythme"] else None for s in seeds]),
        "contretemps": _mediane([s["rythme"]["contretemps"] if s["rythme"] else None for s in seeds]),
    }


# --- La ressemblance, couche par couche ---------------------------------------
# Au point zéro, chaque couche compte autant : on ne sait pas encore ce qui touche chaque personne.
# La pondération de l'équipe apprend ensuite les poids, à partir des ressemblances renvoyées avec chaque
# titre et des réponses du test d'écoute.

COUCHES = ("harmonie", "basse", "rythme", "tempo", "gamme")  # la mélodie n'est pas encore mesurée
SUITES_CONNUES = ("IV-V-I", "ii-V-I", "cadence_rompue", "bVII-IV-I", "boucle_pop", "annees_50", "andalouse", "emprunt_iv")
BINAIRES = {"descendent", "mineur", *(f"suite_{n}" for n in SUITES_CONNUES)}


def mesures(s):
    """Les mesures comparables d'un squelette, couche par couche. None : couche non mesurée."""
    h, b, r, t, g = (s.get(k) for k in COUCHES)
    return {
        "harmonie": None if not h else {
            "rythme_harmonique": math.log2(h["rythme_harmonique"]) if h.get("rythme_harmonique") else None,
            "enrichis": h.get("enrichis"),
            "descendent": float(bool(h.get("accords_descendent"))),
            **{f"suite_{n}": float(n in h.get("suites", [])) for n in SUITES_CONNUES}},
        "basse": None if not b else {k: (min(b[k], 3) if k in ("descentes", "montees") else b[k])
                                      for k in ("descentes", "montees", "conjoints", "sauts", "chromatisme")
                                      if b.get(k) is not None},
        "rythme": None if not r else {k: r[k] for k in ("kick", "caisse", "charleston", "contretemps", "air")
                                      if r.get(k) is not None},
        "tempo": None if not t else {"bpm": math.log2(t["bpm"])},
        "gamme": None if not g else {"mineur": float(g["mode"] == "mineur")},
    }


# Les deux lectures d'un tempo : 140 compté se vit souvent à 70. On compare donc dans la lecture la plus proche,
# avec une petite pénalité (en octaves) quand il faut changer de lecture.
PENALITE_LECTURE = 0.15


def lecture_proche(d):
    """Un écart de tempo en octaves (log2), ramené à la lecture la plus proche : le tempo, sa moitié ou son double."""
    return min((d, d - 1, d + 1), key=abs)


def echelles(base):
    """L'écart habituel de chaque mesure dans la base. Il met toutes les mesures sur la même échelle :
    sans lui, « chaque couche compte autant » ne voudrait rien dire (des battements par minute face à des parts de 0 à 1)."""
    valeurs = {}
    for s in base:
        for couche, m in mesures(s).items():
            for k, v in (m or {}).items():
                if v is not None and k not in BINAIRES:
                    valeurs.setdefault((couche, k), []).append(v)
    return {cle: max(pstdev(v), 0.02) for cle, v in valeurs.items() if len(v) >= 5}


def profil_complet(seeds):
    """Pour chaque mesure : la médiane de tes titres ; pour un trait (0 ou 1), la part de tes titres qui l'ont."""
    prof = {}
    for couche in COUCHES:
        vals = {}
        for s in seeds:
            for k, v in (mesures(s)[couche] or {}).items():
                if v is not None:
                    vals.setdefault(k, []).append(v)
        if vals:
            prof[couche] = {k: (sum(v) / len(v) if k in BINAIRES else median(v)) for k, v in vals.items()}
    return prof


def stats_mix(prof, couches):
    """Show measured values of the picked songs, not similarity scores or weights."""
    stats = []
    def ajouter(couche, label, detail):
        stats.append({"layer": couche, "label": label, "detail": detail})

    if (mineur := couches.get("gamme", {}).get("mineur")) is not None:
        mode = "Major" if mineur == 0 else "Minor" if mineur == 1 else "Major and minor"
        ajouter("scale", "Scale", mode)
    if (rythme := couches.get("harmonie", {}).get("rythme_harmonique")) is not None:
        battements = 2 ** rythme
        ajouter("chords", "Chords", f"Change every {battements:.2g} {'beat' if battements == 1 else 'beats'} (typical)")
    if (pas := couches.get("basse", {}).get("conjoints")) is not None:
        ajouter("bass", "Bass", f"{pas:.0%} small steps between bass notes (typical)")
    if (contretemps := prof.get("contretemps")) is not None:
        ajouter("rhythm", "Rhythm", f"{contretemps:.0%} offbeat hits (typical)")
    elif (air := prof.get("air")) is not None:
        ajouter("rhythm", "Rhythm", f"{1 - air:.0%} of the beat grid has a hit (typical)")
    if (bpm := prof.get("tempo")) is not None:
        vitesse = "Slow" if bpm < 90 else "Fast" if bpm >= 120 else "Midtempo"
        ajouter("tempo", "Tempo", f"{vitesse} · {bpm:.0f} BPM (counted)")
    return stats


def similarites(s, prof, ech):
    """La ressemblance d'un titre avec tes titres, couche par couche, de 0 (rien à voir) à 1 (pareil)."""
    sims = {}
    for couche in COUCHES:
        m, p = mesures(s)[couche], prof.get(couche)
        if not m or not p:
            sims[couche] = None
            continue
        notes = []
        for k, v in m.items():
            if v is None or p.get(k) is None:
                continue
            if k in BINAIRES:
                if k.startswith("suite_") and v == 0 and p[k] == 0:
                    continue  # une suite absente des deux côtés ne dit rien
                notes.append(1 - abs(v - p[k]))
            elif (couche, k) in ech:
                ecart = v - p[k]
                if couche == "tempo":
                    proche = lecture_proche(ecart)
                    ecart = abs(proche) + (PENALITE_LECTURE if proche != ecart else 0)
                notes.append(math.exp(-0.5 * (ecart / ech[(couche, k)]) ** 2))
        sims[couche] = round(sum(notes) / len(notes), 3) if notes else None
    return sims


def normaliser_poids(poids=None):
    """Les poids des couches, ramenés à une somme de 1.
    Sans priorités (rien, ou que des zéros), chaque couche compte autant : c'est le point zéro, pour l'auditeur qui ne
    sait pas ce qu'il aime dans un son. Avec des priorités (l'écran de classement de Vadim, dans l'appli), une couche
    absente vaut 0 : l'auditeur ne l'a pas classée."""
    if poids is not None and not isinstance(poids, dict):
        raise ValueError("poids : un objet {couche: nombre} est attendu")
    for c, w in (poids or {}).items():
        if c not in COUCHES:
            raise ValueError(f"couche inconnue : {c} (couches : {', '.join(COUCHES)})")
        if isinstance(w, bool) or not isinstance(w, (int, float)) or not math.isfinite(w) or w < 0:
            raise ValueError(f"poids de {c} : un nombre positif ou nul")
    total = sum((poids or {}).values())
    if not total:
        return {c: 1 / len(COUCHES) for c in COUCHES}
    return {c: poids.get(c, 0) / total for c in COUCHES}


def priorites(pw):
    """Les poids s'ils expriment des priorités ; None s'ils sont tous égaux, c'est-à-dire au point zéro."""
    return None if max(pw.values()) - min(pw.values()) < 1e-9 else pw


def note(sims, poids):
    """La moyenne pondérée des ressemblances. Une couche non mesurée ne compte ni pour ni contre."""
    total = sum(poids[c] for c, v in sims.items() if v is not None)
    return round(sum(poids[c] * v for c, v in sims.items() if v is not None) / total, 3) if total else 0.0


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
            filtres.append((f"keep: {phrase(trait, langue)}" if en else f"garder : {phrase(trait, langue)}",
                            lambda c, t=trait: t in c["traits"]))
        else:
            filtres.append((f"keep the {COUCHES_EN.get(couche, couche)}: nothing distinctive to keep in your vein" if en
                            else f"garder la {couche} : rien de distinctif à garder dans ta veine", None))
    if reglages.get("tempo") and prof["tempo"]:
        lent = reglages["tempo"] == "plus_lent"
        nom = ("slower: counted tempo at least 10% below yours" if lent else "faster: counted tempo at least 10% above yours") if en else \
              ("plus lent : tempo compté au moins 10 % sous le tien" if lent else "plus rapide : tempo compté au moins 10 % au-dessus du tien")
        # Ici on compare les tempos comptés tels quels. Ramener à la lecture la plus proche, juste pour une ressemblance,
        # inverserait le sens : 81 face à 125 se relirait 162, donc « plus rapide ».
        filtres.append((nom, lambda c, lent=lent, ref=prof["tempo"]: c["tempo"] is not None and (
            c["tempo"]["bpm"] <= 0.9 * ref if lent else c["tempo"]["bpm"] >= 1.1 * ref)))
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

PHRASES_COUCHE = {
    "fr": {"harmonie": "des accords qui ressemblent aux tiens", "basse": "une basse qui bouge comme la tienne",
           "rythme": "une batterie qui frappe comme dans tes titres", "tempo": "le même tempo que tes titres",
           "gamme": "la même couleur, majeure ou mineure, que tes titres"},
    "en": {"harmonie": "chords like yours", "basse": "a bass line that moves like yours",
           "rythme": "drums that hit like in your songs", "tempo": "the same tempo as your songs",
           "gamme": "the same colour, major or minor, as your songs"},
}
# Un seul titre de départ : les phrases qui disent « tes titres » passent au singulier.
UN_TITRE = {
    "fr": {"rythme": "une batterie qui frappe comme dans ton titre", "tempo": "le même tempo que ton titre",
           "gamme": "la même couleur, majeure ou mineure, que ton titre"},
    "en": {"rythme": "drums that hit like in your song", "tempo": "the same tempo as your song",
           "gamme": "the same colour, major or minor, as your song"},
}
NOMS_COUCHE = {"fr": {"harmonie": "l'harmonie", "basse": "la basse", "rythme": "le rythme", "tempo": "le tempo",
                      "gamme": "la couleur (majeure ou mineure)"},
               "en": {"harmonie": "the harmony", "basse": "the bass", "rythme": "the rhythm", "tempo": "the tempo",
                      "gamme": "the colour (major or minor)"}}


def raisons(c, communs, seeds, sims, aimes=(), langue="fr", prio=None):
    """Ce que le titre partage avec tes morceaux, en mots simples, uniquement à partir de ce qui est mesuré :
    d'abord les traits de ta veine qu'il a (exemple pris de préférence dans la playlist), puis les couches
    où il te ressemble le plus (70 % ou plus).
    Avec des priorités (`prio`), les raisons suivent l'ordre choisi par l'auditeur : pour chaque couche classée, un
    trait de ta veine s'il en a un, sinon sa ressemblance ; puis les autres traits de ta veine. Une couche hors du
    classement n'est pas citée pour sa ressemblance."""
    titres = {s["id"]: s.get("titre", "") for s in seeds}

    def du_trait(v):
        p = v["phrase"]
        exemple = next((i for i in v["chez"] if i in aimes), v["chez"][0])
        return (f"{p[0].upper()}{p[1:]}, like in “{titres[exemple]}”" if langue == "en"
                else f"{p[0].upper()}{p[1:]}, comme dans « {titres[exemple]} »")

    def de_la_couche(couche, x):
        p = (UN_TITRE[langue].get(couche) if len(seeds) == 1 else None) or PHRASES_COUCHE[langue][couche]
        return f"{p[0].upper()}{p[1:]} ({round(100 * x)}{'%' if langue == 'en' else ' %'})"

    if prio:
        phrases, dits = [], []
        for couche in sorted((k for k in COUCHES if prio[k] > 0), key=lambda k: -prio[k]):
            v = next((v for v in communs if v["couche"] == couche), None)
            if v:
                phrases.append(du_trait(v))
                dits.append(v)
            elif sims.get(couche) is not None and (sims[couche] >= 0.7 or not phrases):
                phrases.append(de_la_couche(couche, sims[couche]))
        phrases += [du_trait(v) for v in communs if v not in dits]
        return phrases[:3]
    phrases, couvertes = [], set()
    for v in communs[:2]:
        phrases.append(du_trait(v))
        couvertes.add(v["couche"])
    proches = sorted(((k, x) for k, x in sims.items() if x is not None and k not in couvertes), key=lambda kx: -kx[1])
    for couche, x in proches:
        if len(phrases) >= 3 or (x < 0.7 and phrases):
            break
        phrases.append(de_la_couche(couche, x))
    return phrases


def trio(squelettes, base):
    """Pour la Spyglass : parmi les favoris analysés, les 3 qui se ressemblent le plus entre eux, ta veine.
    Chaque paire est notée dans les deux sens (toutes les couches à égalité), puis moyennée ; le trio retenu est celui
    dont la paire la moins proche est la plus proche possible, avec trois artistes différents quand c'est possible."""
    if len(squelettes) < 3:
        raise ValueError("il faut au moins 3 titres analysés")
    ech, pw = echelles(base), normaliser_poids()
    profils = [profil_complet([s]) for s in squelettes]
    n = len(squelettes)
    proche = [[0.0] * n for _ in range(n)]
    for i, j in itertools.combinations(range(n), 2):
        proche[i][j] = proche[j][i] = (note(similarites(squelettes[i], profils[j], ech), pw)
                                       + note(similarites(squelettes[j], profils[i], ech), pw)) / 2
    artiste = [nom_simple(s["artiste"]["nom"]) for s in squelettes]
    trios = list(itertools.combinations(range(n), 3))
    distincts = [c for c in trios if len({artiste[x] for x in c}) == 3]
    paires = lambda c: [proche[c[0]][c[1]], proche[c[0]][c[2]], proche[c[1]][c[2]]]
    meilleur = max(distincts or trios, key=lambda c: (min(paires(c)), sum(paires(c))))
    return {"ids": [squelettes[x]["id"] for x in meilleur], "cohesion": round(min(paires(meilleur)), 3)}


def playlist(seeds, candidats, base, reglages=None, n_aimes=3, n_emergents=2, langue="fr", poids=None):
    """Les 3 titres de l'auditeur qui représentent le mieux son squelette, puis les 2 candidats qui lui
    ressemblent le plus, toutes couches pondérées (au point zéro, à égalité). Chaque titre porte ses ressemblances."""
    ve = veine(seeds, frequences(base), langue=langue)
    prof = profil(seeds)
    pc, ech, pw = profil_complet(seeds), echelles(base), normaliser_poids(poids)

    def evaluer(s):
        sims = similarites(s, pc, ech)
        return note(sims, pw), sims

    notes_seeds = {s["id"]: evaluer(s) for s in seeds}
    aimes = [s["id"] for s in sorted(seeds, key=lambda s: -notes_seeds[s["id"]][0])[:n_aimes]]
    retenus, notes = appliquer(candidats, ve, prof, reglages or {}, langue)
    classes = sorted(((evaluer(c), c) for c in retenus), key=lambda x: -x[0][0])
    emergents, artistes = [], set()
    for (score, sims), c in classes:
        if nom_simple(c["artiste"]["nom"]) in artistes:
            continue
        artistes.add(nom_simple(c["artiste"]["nom"]))
        communs = [v for v in ve if v["trait"] in c["traits"]]
        emergents.append({"id": c["id"], "score": score, "similarites": sims,
                          "raisons": raisons(c, communs, seeds, sims, aimes, langue, priorites(pw))})
        if len(emergents) == n_emergents:
            break
    return {"veine": ve, "profil": prof, "poids": pw, "reglages": notes, "emergents": emergents, "stats": stats_mix(prof, pc),
            "aimes": [{"id": i, "score": notes_seeds[i][0], "similarites": notes_seeds[i][1]} for i in aimes]}


def paires_test(seeds, candidats, base, n=3, langue="fr", origines=None, poids=None):
    """Les paires du test d'écoute, sur tout le squelette, chacune de deux titres d'artistes émergents.

    1. La paire « squelette » : le titre le plus proche de tout ton squelette face au plus éloigné.
    2. Les paires « couche » : deux titres qui se ressemblent partout sauf sur une couche. Elles disent
       quelle couche te touche le plus : c'est la matière de la pondération.
    Les deux titres viennent de préférence du même voisinage d'artistes (genre proche), aucun ne sert deux fois,
    et chaque paire emporte les ressemblances des deux titres, couche par couche.
    """
    origines = origines or {}
    pc, ech, pw = profil_complet(seeds), echelles(base), normaliser_poids(poids)
    sims = {c["id"]: similarites(c, pc, ech) for c in candidats}
    notes_c = {i: note(x, pw) for i, x in sims.items()}
    artiste = {c["id"]: nom_simple(c["artiste"]["nom"]) for c in candidats}
    voisins = lambda a, b: origines.get(a) is not None and origines.get(a) == origines.get(b)
    couples = [(a, b) for a in sims for b in sims if a < b and artiste[a] != artiste[b]]
    paires, entendus = [], set()

    def poser(a, b, type_, couche, ecart):
        proche, loin = (a, b) if (sims[a][couche] if couche else notes_c[a]) >= (sims[b][couche] if couche else notes_c[b]) else (b, a)
        entendus.update((a, b))
        if couche:
            nom = NOMS_COUCHE[langue][couche]
            sien, celui = ("le sien", "celui") if couche in ("tempo", "rythme") else ("la sienne", "celle")
            explication = (f"the two are alike except for {nom}: this one matches your songs at {round(100 * sims[proche][couche])}%, "
                           f"the other at {round(100 * sims[loin][couche])}%." if langue == "en" else
                           f"les deux se ressemblent, sauf sur {nom} : {sien} ressemble à {celui} de tes favoris à "
                           f"{round(100 * sims[proche][couche])} %, l'autre à {round(100 * sims[loin][couche])} %.")
        else:
            explication = (f"it matches your whole skeleton at {round(100 * notes_c[proche])}%, the other at "
                           f"{round(100 * notes_c[loin])}%, every layer counting the same." if langue == "en" else
                           f"il ressemble à tout ton squelette à {round(100 * notes_c[proche])} %, l'autre à "
                           f"{round(100 * notes_c[loin])} %, chaque couche comptant autant.")
        paires.append({"trait": type_, "couche": couche, "avec": proche, "sans": loin, "meme_voisinage": voisins(a, b),
                       "explication": explication, "ecart": round(ecart, 3),
                       "similarites": {"avec": sims[proche], "sans": sims[loin]},
                       "scores": {"avec": notes_c[proche], "sans": notes_c[loin]}})

    # 1. Tout le squelette : le plus grand écart de ressemblance, de préférence dans un même voisinage.
    if couples:
        a, b = max(couples, key=lambda ab: (voisins(*ab), abs(notes_c[ab[0]] - notes_c[ab[1]])))
        if abs(notes_c[a] - notes_c[b]) >= 0.05:
            poser(a, b, "squelette", None, abs(notes_c[a] - notes_c[b]))
    # 2. Une couche à la fois : un grand écart sur cette couche, un petit sur les autres.
    def contraste(a, b, couche):
        if sims[a][couche] is None or sims[b][couche] is None:
            return None
        autres = [abs(sims[a][k] - sims[b][k]) for k in COUCHES if k != couche and sims[a][k] is not None and sims[b][k] is not None]
        return abs(sims[a][couche] - sims[b][couche]) - (sum(autres) / len(autres) if autres else 0)
    choix = []
    for couche in COUCHES:
        notes_couche = [((voisins(a, b), c), a, b) for a, b in couples if a not in entendus and b not in entendus
                        and (c := contraste(a, b, couche)) is not None and c >= 0.2]
        if notes_couche:
            (vois, c), a, b = max(notes_couche)
            choix.append((c, couche, a, b))
    for c, couche, a, b in sorted(choix, reverse=True):
        if len(paires) >= n:
            break
        if a in entendus or b in entendus:
            continue
        poser(a, b, f"couche:{couche}", couche, c)
    return {"paires": paires, "poids": pw}
