"""Le squelette d'un extrait de 30 secondes : harmonie, basse, rythme, tempo et gamme.

Une mesure vaut None quand elle n'a pas pu être faite (pas assez de temps détectés,
pas de basse audible) : None veut dire « non mesuré », jamais « absent ».
La mélodie (notes seules, appoggiatures) n'est pas encore mesurée dans cette version.
"""
import contextlib
import io

import numpy as np

VERSION = 1
SR = 22050
NOTES = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}
NOMS = ["do", "do♯", "ré", "mi♭", "mi", "fa", "fa♯", "sol", "la♭", "la", "si♭", "si"]

_modeles = {}


def modeles():
    """Charge Beat This! et lv-chordia une seule fois par processus."""
    if not _modeles:
        import torch
        from beat_this.inference import File2Beats
        from lv_chordia.session import LVChordiaSession

        torch.set_num_threads(2)
        _modeles["temps"] = File2Beats(checkpoint_path="final0", device="cpu", dbn=False)
        session = LVChordiaSession(device="cpu")
        session.load()
        _modeles["accords"] = session
    return _modeles


# --- Tempo ---------------------------------------------------------------

def mesurer_temps(chemin):
    """Les temps en secondes. Beat This! renvoie les temps puis les premiers temps de mesure."""
    a, b = modeles()["temps"](chemin)
    temps = np.asarray(a if len(a) >= len(b) else b, dtype=float)
    return temps if len(temps) >= 8 else None


def decrire_tempo(temps):
    if temps is None:
        return None
    ecarts = np.diff(temps)
    habituel = float(np.median(ecarts))
    # La moyenne des écarts proches de l'écart habituel : l'écart médian seul est arrondi au 1/50 s par Beat This!
    # (les tempos tombaient en escalier : 130,4 ; 136,4 ; 142,9…), et un temps manqué ne doit pas compter.
    proches = ecarts[np.abs(ecarts - habituel) <= 0.25 * habituel]
    bpm = 60.0 / float(proches.mean() if len(proches) else habituel)
    # On ne choisit pas entre le tempo compté et sa moitié : les deux lectures existent (Zombie 165 ou 83),
    # et la comparaison des tempos les accepte toutes les deux (veine.similarites).
    return {"bpm": round(bpm, 1), "nb_temps": int(len(temps))}


# --- Harmonie ------------------------------------------------------------

def mesurer_accords(chemin):
    """Les accords de lv-chordia : [étiquette, début, fin], sans les silences ni les accords de moins de 0,3 s."""
    with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):  # une ligne par modèle
        segments = modeles()["accords"].infer(chemin)
    accords = []
    for s in segments:
        lab, debut, fin = s["chord"], float(s["start_time"]), float(s["end_time"])
        if lab in ("N", "X") or fin - debut < 0.3:
            continue
        if accords and accords[-1][0] == lab:
            accords[-1][2] = fin
        else:
            accords.append([lab, debut, fin])
    return accords


def lire_accord(lab):
    """« A:min7 » → (9, 'm', True) : hauteur de la fondamentale, triade (M, m, d), accord enrichi ou non."""
    racine, _, reste = lab.partition(":")
    hauteur = (NOTES[racine[0]] + racine[1:].count("#") - racine[1:].count("b")) % 12
    qualite = reste.split("/")[0] or "maj"
    if "dim" in qualite:
        triade = "d"
    elif qualite.startswith("min"):
        triade = "m"
    else:
        triade = "M"  # maj, 7, maj7, sus, aug : on les range avec les accords majeurs
    return hauteur, triade, qualite not in ("maj", "min")


POIDS = {
    "majeur": {(0, "M"): 3.0, (7, "M"): 2.0, (5, "M"): 1.5, (9, "m"): 1.2, (2, "m"): 1.0,
               (4, "m"): 0.8, (10, "M"): 0.8, (11, "d"): 0.5},
    "mineur": {(0, "m"): 3.0, (7, "M"): 1.5, (7, "m"): 1.0, (5, "m"): 1.5, (8, "M"): 1.2,
               (10, "M"): 1.2, (3, "M"): 1.0, (2, "d"): 0.5},
}


def tonalite(suite):
    """La tonalité qui explique le mieux la suite [(hauteur, triade)] ; ambiguë si la deuxième est à 90 %."""
    if not suite:
        return None
    scores = []
    for tonique in range(12):
        for mode, poids in POIDS.items():
            s = sum(poids.get(((h - tonique) % 12, t), -0.5) for h, t in suite)
            for h, t in (suite[0], suite[-1]):  # un extrait commence ou finit souvent sur la tonique
                if (h - tonique) % 12 == 0 and t == ("M" if mode == "majeur" else "m"):
                    s += 1.0
            scores.append((s, tonique, mode))
    scores.sort(reverse=True)
    (s1, tonique, mode), s2 = scores[0], scores[1][0]
    return {"tonique": tonique, "mode": mode, "nom": f"{NOMS[tonique]} {mode}",
            "ambigue": bool(s1 <= 0 or s2 >= 0.9 * s1)}


CHIFFRES = {0: "I", 1: "bII", 2: "II", 3: "bIII", 4: "III", 5: "IV", 6: "#IV", 7: "V",
            8: "bVI", 9: "VI", 10: "bVII", 11: "VII"}


def chiffrer(hauteur, triade, tonique):
    """Le degré en chiffres romains : majuscules pour un accord majeur, minuscules pour un mineur."""
    c = CHIFFRES[(hauteur - tonique) % 12]
    alteration, degre = c[: len(c) - len(c.lstrip("b#"))], c.lstrip("b#")
    if triade == "m":
        return alteration + degre.lower()
    if triade == "d":
        return alteration + degre.lower() + "°"
    return c


SUITES = {  # nom : (motif, boucle) ; une boucle se reconnaît dans n'importe quelle rotation
    "IV-V-I": (["IV", "V", "I"], False),
    "ii-V-I": (["ii", "V", "I"], False),
    "cadence_rompue": (["V", "vi"], False),
    "bVII-IV-I": (["bVII", "IV", "I"], False),
    "boucle_pop": (["I", "V", "vi", "IV"], True),
    "annees_50": (["I", "vi", "IV", "V"], True),
}


def compter(degres, motif):
    """Combien de fois une rotation de la boucle apparaît."""
    k = len(motif)
    formes = [motif[i:] + motif[:i] for i in range(k)]
    return sum(degres[i:i + k] in formes for i in range(len(degres) - k + 1))


def trouver(degres, motif, boucle):
    k = len(motif)
    formes = [motif[i:] + motif[:i] for i in range(k)] if boucle else [motif]
    return any(degres[i:i + k] == f for f in formes for i in range(len(degres) - k + 1))


def decrire_harmonie(accords, ibi):
    if len(accords) < 2:
        return None
    lus = [lire_accord(lab) for lab, _, _ in accords]
    suite = [(h, t) for h, t, _ in lus]
    ton = tonalite(suite)
    degres = [chiffrer(h, t, ton["tonique"]) for h, t in suite]
    # Une boucle n'a pas de tonalité tranchée : en mineur, la boucle pop s'écrit i–bVI–bIII–bVII.
    # On la cherche donc dans la tonalité majeure relative.
    relatif = ton["tonique"] if ton["mode"] == "majeur" else (ton["tonique"] + 3) % 12
    degres_boucle = [chiffrer(h, t, relatif) for h, t in suite]
    suites = {nom for nom, (motif, boucle) in SUITES.items()
              if trouver(degres_boucle if boucle else degres, motif, boucle)}
    if {"boucle_pop", "annees_50"} <= suites:
        suites.discard(min(("boucle_pop", "annees_50"), key=lambda n: compter(degres_boucle, SUITES[n][0])))
    # On n'annonce pas une cadence qui n'est qu'un morceau d'une boucle déjà trouvée.
    for boucle in {"boucle_pop", "annees_50"} & suites:
        tour = SUITES[boucle][0] * 2
        suites -= {n for n in ("IV-V-I", "cadence_rompue") if trouver(tour, SUITES[n][0], False)}
    if ton["mode"] == "majeur" and "iv" in degres:
        suites.add("emprunt_iv")
    sauts = [((b[0] - a[0] + 6) % 12) - 6 for a, b in zip(suite, suite[1:])]
    if any(sauts[i:i + 3] == [-2, -2, -1] and suite[i + 3][1] == "M" for i in range(len(sauts) - 2)):
        suites.add("andalouse")
    durees = [fin - debut for _, debut, fin in accords]
    return {
        "accords": [[lab, round(d, 2), round(f, 2)] for lab, d, f in accords],
        "tonalite": ton,
        "degres": degres,
        "suites": sorted(suites),
        # La fondamentale descend d'un ou deux demi-tons au moins trois fois de suite (do, si, la, sol).
        "accords_descendent": any(all(s in (-1, -2) for s in sauts[i:i + 3]) for i in range(len(sauts) - 2)),
        "enrichis": round(sum(d for d, (_, _, e) in zip(durees, lus) if e) / sum(durees), 2),
        "rythme_harmonique": round(float(np.median(durees)) / ibi, 1) if ibi else None,
    }


# --- Basse ---------------------------------------------------------------

def series(intervalles, pas):
    """Longueurs des séries d'intervalles consécutifs qui appartiennent tous à `pas`."""
    longueurs, n = [], 0
    for iv in intervalles + [None]:
        if iv in pas:
            n += 1
        elif n:
            longueurs.append(n)
            n = 0
    return longueurs


def decrire_basse(y, sr, temps):
    """La ligne de basse, une note par temps, lue sous 200 Hz."""
    if temps is None:
        return None
    import librosa
    from scipy.signal import butter, sosfiltfilt

    grave = sosfiltfilt(butter(4, 200, btype="low", fs=sr, output="sos"), y)
    if np.sqrt(np.mean(grave ** 2)) < 0.1 * np.sqrt(np.mean(y ** 2)):
        return None  # pas de basse audible
    hop = 512
    chroma = librosa.feature.chroma_cqt(y=grave, sr=sr, hop_length=hop, fmin=librosa.note_to_hz("E1"),
                                        n_octaves=3, bins_per_octave=36)
    cadres = librosa.time_to_frames(temps, sr=sr, hop_length=hop)
    par_temps = librosa.util.sync(chroma, cadres, aggregate=np.median).argmax(axis=0)
    notes = [int(n) for i, n in enumerate(par_temps) if i == 0 or n != par_temps[i - 1]]
    ivs = [((b - a + 6) % 12) - 6 for a, b in zip(notes, notes[1:])]
    if len(ivs) < 4:
        return None
    n = len(ivs)
    return {
        "notes": [NOMS[x] for x in notes[:24]],
        "descentes": sum(1 for k in series(ivs, {-1, -2}) if k >= 3),  # 4 notes qui descendent pas à pas
        "montees": sum(1 for k in series(ivs, {1, 2}) if k >= 3),
        "conjoints": round(sum(abs(i) in (1, 2) for i in ivs) / n, 2),
        "sauts": round(sum(abs(i) >= 5 for i in ivs) / n, 2),
        "chromatisme": round(sum(abs(i) == 1 for i in ivs) / n, 2),
        "nb_intervalles": n,
    }


# --- Rythme --------------------------------------------------------------

BANDES = {"kick": (30, 120), "caisse": (150, 2500), "charleston": (6000, 11000)}


def decrire_rythme(y, sr, temps):
    """Les attaques de chaque bande, posées sur une grille de 4 pas par temps (16 par mesure)."""
    if temps is None:
        return None
    import librosa

    hop = 256
    spectre = np.abs(librosa.stft(y, n_fft=2048, hop_length=hop))
    freqs = librosa.fft_frequencies(sr=sr, n_fft=2048)
    grille = np.array([a + (b - a) * k / 4 for a, b in zip(temps, temps[1:]) for k in range(4)])
    occupe = np.zeros(len(grille), bool)
    densites, contre, total = {}, 0, 0
    for nom, (bas, haut) in BANDES.items():
        energie = np.log1p(spectre[(freqs >= bas) & (freqs < haut)].sum(axis=0))
        flux = np.maximum(0, np.diff(energie, prepend=energie[:1]))
        attaques = librosa.onset.onset_detect(onset_envelope=flux, sr=sr, hop_length=hop, units="time")
        pas = np.zeros(len(grille), bool)
        for t in attaques:
            i = int(np.argmin(np.abs(grille - t)))
            if abs(grille[i] - t) <= 0.06:
                pas[i] = True
        densites[nom] = round(float(pas.mean()), 2)
        occupe |= pas
        idx = np.flatnonzero(pas)
        contre += int((idx % 2 == 1).sum())
        total += len(idx)
    return {**densites,
            "contretemps": round(contre / total, 2) if total else None,  # attaques entre les croches
            "air": round(1 - float(occupe.mean()), 2)}  # part des pas où rien ne frappe


# --- Le squelette complet ------------------------------------------------

TRAITS = {  # id : (couche, ce que ça veut dire, en mots simples)
    "basse_descend": ("basse", "la basse descend marche par marche"),
    "basse_monte": ("basse", "la basse monte marche par marche"),
    "basse_saute": ("basse", "la basse saute par grands intervalles"),
    "accords_descendent": ("harmonie", "les accords descendent marche par marche"),
    "IV-V-I": ("harmonie", "la cadence IV–V–I, qui ramène à l'accord de départ"),
    "ii-V-I": ("harmonie", "l'enchaînement ii–V–I"),
    "cadence_rompue": ("harmonie", "la cadence rompue (V–vi) : on attend l'accord de départ, on tombe à côté"),
    "bVII-IV-I": ("harmonie", "l'enchaînement bVII–IV–I"),
    "boucle_pop": ("harmonie", "la boucle I–V–vi–IV"),
    "annees_50": ("harmonie", "la suite des années 50 (I–vi–IV–V)"),
    "andalouse": ("harmonie", "la cadence andalouse, quatre accords qui descendent"),
    "emprunt_iv": ("harmonie", "un accord mineur emprunté (le iv) dans un morceau majeur"),
    "accords_enrichis": ("harmonie", "des accords enrichis (septièmes, neuvièmes)"),
    "accords_longs": ("harmonie", "des accords tenus longtemps"),
    "accords_rapides": ("harmonie", "des accords qui changent tous les deux temps ou plus vite"),
    "mineur": ("gamme", "une couleur mineure, plutôt sombre"),
    "majeur": ("gamme", "une couleur majeure, plutôt lumineuse"),
    "syncope": ("rythme", "beaucoup de coups entre les temps"),
    "aere": ("rythme", "une production aérée, avec de l'espace"),
    "dense": ("rythme", "une production dense, pleine"),
    # Pas de trait de tempo (« lent », « rapide ») : un tempo se lit compté ou à moitié (Zombie 165 ou 83), et le
    # détecteur compte parfois un rap à 122 à moitié. Le tempo ne parle que par la ressemblance, qui accepte les deux lectures.
}

# Les mêmes phrases pour l'appli, qui est en anglais. Un test vérifie qu'aucun trait n'en manque.
TRAITS_EN = {
    "basse_descend": "the bass walks down step by step",
    "basse_monte": "the bass walks up step by step",
    "basse_saute": "the bass jumps in wide leaps",
    "accords_descendent": "the chords step down one after another",
    "IV-V-I": "the IV–V–I cadence, which leads back home",
    "ii-V-I": "the ii–V–I progression",
    "cadence_rompue": "the deceptive cadence (V–vi): you expect home and land next door",
    "bVII-IV-I": "the bVII–IV–I progression",
    "boucle_pop": "the I–V–vi–IV loop",
    "annees_50": "the fifties progression (I–vi–IV–V)",
    "andalouse": "the Andalusian cadence, four chords stepping down",
    "emprunt_iv": "a borrowed minor chord (the iv) in a major song",
    "accords_enrichis": "rich chords (sevenths, ninths)",
    "accords_longs": "chords held for a long time",
    "accords_rapides": "chords that change every two beats or faster",
    "mineur": "a minor colour, rather dark",
    "majeur": "a major colour, rather bright",
    "syncope": "lots of hits between the beats",
    "aere": "an airy production, with space",
    "dense": "a dense, full production",
}
LANGUES = ("fr", "en")


def phrase(trait, langue="fr"):
    return TRAITS_EN[trait] if langue == "en" else TRAITS[trait][1]


def traits(f):
    """Les traits présents dans un squelette ; un trait d'une couche non mesurée n'est ni présent ni absent."""
    t = set()
    if b := f["basse"]:
        # Une seule descente de 4 notes dans l'extrait suffit : c'est ce qu'Aurian a entendu sur 5 titres sur 5
        # (« elle monte par moments puis descend sur le motif de fin »). En exiger deux en écartait 4.
        if b["descentes"] >= 1:
            t.add("basse_descend")
        if b["montees"] >= 1:
            t.add("basse_monte")
        if b["sauts"] >= 0.4 and b["nb_intervalles"] >= 6:
            t.add("basse_saute")
    if h := f["harmonie"]:
        t.update(h["suites"])
        if h["accords_descendent"]:
            t.add("accords_descendent")
        if h["enrichis"] >= 0.25:
            t.add("accords_enrichis")
        if (rh := h["rythme_harmonique"]) is not None:
            if rh >= 4:
                t.add("accords_longs")
            elif rh <= 2:
                t.add("accords_rapides")
    if g := f["gamme"]:
        t.add("mineur" if g["mode"] == "mineur" else "majeur")
    if r := f["rythme"]:
        if r["contretemps"] is not None and r["contretemps"] >= 0.42:
            t.add("syncope")
        if r["air"] >= 0.55:
            t.add("aere")
        elif r["air"] <= 0.25:
            t.add("dense")
    return sorted(t)


def analyser(chemin):
    """Le squelette d'un fichier audio (chemin absolu : lv-chordia résout les chemins relatifs à côté de son code)."""
    import librosa

    y, sr = librosa.load(chemin, sr=SR, mono=True)
    temps = mesurer_temps(chemin)
    return deriver({
        "version": VERSION,
        "duree": round(len(y) / sr, 1),
        "melodie": None,
        "accords": mesurer_accords(chemin),
        "basse": decrire_basse(y, sr, temps),
        "rythme": decrire_rythme(y, sr, temps),
        "tempo": decrire_tempo(temps),
    })


def deriver(f):
    """Recalcule ce qui dépend de nos règles (suites, traits) à partir des mesures gardées.

    Seules les mesures coûteuses (accords, tempo compté, basse, rythme) sont en cache :
    changer une règle ne demande pas de réanalyser l'audio.
    """
    accords = f.get("accords") or (f.get("harmonie") or {}).get("accords") or []
    tempo = {k: v for k, v in f["tempo"].items() if k != "ressenti"} if f.get("tempo") else None  # « ressenti » : abandonné
    harmonie = decrire_harmonie(accords, 60 / tempo["bpm"] if tempo else None)
    g = {**f, "accords": accords, "tempo": tempo, "harmonie": harmonie,
         "gamme": None if harmonie is None else {"mode": harmonie["tonalite"]["mode"],
                                                 "ambigue": harmonie["tonalite"]["ambigue"]}}
    g["traits"] = traits(g)
    return g


if __name__ == "__main__":
    import json
    import sys
    from pathlib import Path

    for p in sys.argv[1:]:
        print(json.dumps({"fichier": Path(p).name, **analyser(str(Path(p).resolve()))}, ensure_ascii=False))
