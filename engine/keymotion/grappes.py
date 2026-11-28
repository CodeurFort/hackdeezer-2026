"""Les veines d'un auditeur : ses favoris regroupés par squelette, pour la Spyglass.

Un auditeur n'a pas un seul goût. Au lieu de chercher toujours le même trio parmi tous ses favoris, on regroupe
d'abord ses favoris en familles qui se ressemblent (ses « veines »), puis on tire une famille au sort et on prend
son trio. Chaque fouille reste cohérente, mais peut explorer une autre facette de ses goûts.

La ressemblance entre deux favoris est celle du moteur (veine.similarites et veine.note, toutes les couches à
égalité), notée dans les deux sens puis moyennée, comme dans veine.trio : les familles sont donc d'accord avec les
raisons que l'appli donne ensuite. Le regroupement est hiérarchique, par moyenne des liens : on réunit les deux
familles les plus proches tant que leur ressemblance moyenne reste au-dessus d'un seuil. Le résultat ne dépend
d'aucun tirage : les mêmes favoris donnent toujours les mêmes familles.
"""
import itertools
import os
import random

from . import veine as ve
from .deezer import nom_simple

# Le seuil de ressemblance moyenne pour réunir deux familles (de 0 à 1). Par défaut, il est trouvé pour chaque
# auditeur (seuil_auto) : les ressemblances dépendent de ses goûts, un seuil fixe regrouperait tout chez l'un et
# rien chez l'autre. On peut le fixer sans toucher au code : KEYMOTION_SEUIL_GRAPPES=0.9 au lancement du moteur.
SEUIL = float(os.environ["KEYMOTION_SEUIL_GRAPPES"]) if os.environ.get("KEYMOTION_SEUIL_GRAPPES") else None
TAILLE_MIN = 3  # une famille doit pouvoir donner un trio
ECART_MIN = 0.02  # sous cet écart entre deux étapes du regroupement, les favoris ne forment qu'une seule veine


def matrice(squelettes, base):
    """La ressemblance de chaque paire de favoris, de 0 à 1 (la diagonale vaut 1)."""
    ech, pw = ve.echelles(base), ve.normaliser_poids()
    profils = [ve.profil_complet([s]) for s in squelettes]
    n = len(squelettes)
    proche = [[1.0 if i == j else 0.0 for j in range(n)] for i in range(n)]
    for i, j in itertools.combinations(range(n), 2):
        proche[i][j] = proche[j][i] = (ve.note(ve.similarites(squelettes[i], profils[j], ech), pw)
                                       + ve.note(ve.similarites(squelettes[j], profils[i], ech), pw)) / 2
    return proche


def lien(a, b, proche):
    """La ressemblance moyenne entre deux familles (moyenne de toutes leurs paires)."""
    return sum(proche[i][j] for i in a for j in b) / (len(a) * len(b))


def cohesion(groupe, proche):
    """La ressemblance moyenne à l'intérieur d'une famille (1 pour un titre seul)."""
    paires = list(itertools.combinations(groupe, 2))
    return sum(proche[i][j] for i, j in paires) / len(paires) if paires else 1.0


def _fusions(proche, seuil=None):
    """Le regroupement pas à pas : à chaque étape, les deux familles les plus proches se réunissent, tant que leur
    ressemblance moyenne atteint le seuil (sans seuil : jusqu'à une seule famille).
    Renvoie les familles finales et la ressemblance de chaque fusion faite, dans l'ordre."""
    groupes, liens = [[i] for i in range(len(proche))], []
    while len(groupes) > 1:
        a, b = max(((a, b) for k, a in enumerate(groupes) for b in groupes[k + 1:]),
                   key=lambda p: (lien(*p, proche), -min(p[0] + p[1])))  # à égalité, l'ordre d'arrivée décide
        if seuil is not None and lien(a, b, proche) < seuil:
            break  # les deux familles les plus proches ne le sont pas assez : on s'arrête là
        liens.append(lien(a, b, proche))
        groupes.remove(a)
        groupes.remove(b)
        groupes.append(sorted(a + b))
    return groupes, liens


def seuil_auto(proche):
    """Le seuil propre à cet auditeur : on coupe le regroupement là où la ressemblance chute le plus d'une fusion à la
    suivante (le plus grand « saut » de l'arbre), pourvu qu'il reste au moins une famille de 3 titres.
    Si aucune chute ne dépasse ECART_MIN, ses favoris se ressemblent tous autant : une seule veine."""
    _, liens = _fusions(proche)
    meilleur = None
    for k in range(len(liens) - 1):
        ecart = liens[k] - liens[k + 1]
        coupe = (liens[k] + liens[k + 1]) / 2
        if ecart >= ECART_MIN and (meilleur is None or ecart > meilleur[0]):
            if any(len(g) >= TAILLE_MIN for g in _fusions(proche, coupe)[0]):
                meilleur = (ecart, coupe)
    return meilleur[1] if meilleur else (min(liens) - 1e-9 if liens else 0.0)  # non arrondi : la coupe doit tomber juste


def regrouper(proche, seuil=None):
    """Les familles, sous forme de listes d'indices : des plus grandes aux plus petites, puis des plus soudées.
    Sans seuil, celui de l'environnement (KEYMOTION_SEUIL_GRAPPES), sinon seuil_auto."""
    if seuil is None:
        seuil = SEUIL if SEUIL is not None else seuil_auto(proche)
    groupes, _ = _fusions(proche, seuil)
    return sorted(groupes, key=lambda g: (-len(g), -cohesion(g, proche), g[0]))


def trio_dans(groupe, proche, artistes):
    """Le trio le plus soudé d'une famille, avec la règle de veine.trio : la paire la moins proche est la plus proche
    possible, et trois artistes différents quand c'est possible."""
    trios = list(itertools.combinations(groupe, 3))
    distincts = [c for c in trios if len({artistes[x] for x in c}) == 3]
    paires = lambda c: [proche[c[0]][c[1]], proche[c[0]][c[2]], proche[c[1]][c[2]]]
    meilleur = max(distincts or trios, key=lambda c: (min(paires(c)), sum(paires(c))))
    return list(meilleur), round(min(paires(meilleur)), 3)


def grappes(squelettes, base, seuil=None, langue="fr"):
    """Les veines d'un auditeur, à partir de ses favoris analysés.

    Renvoie {"veines": [...], "isoles": [ids]}. Chaque veine : ses titres, sa cohésion, son trio, les traits que ses
    titres partagent (comme la veine d'une playlist) et un nom fait de ces traits. Les favoris qui ne ressemblent
    assez à aucun autre, ou dont la famille compte moins de 3 titres, sont dans « isoles ».
    """
    if len(squelettes) < TAILLE_MIN:
        raise ValueError("il faut au moins 3 titres analysés")
    proche = matrice(squelettes, base)
    if seuil is None:
        seuil = SEUIL if SEUIL is not None else seuil_auto(proche)
    artistes = [nom_simple(s["artiste"]["nom"]) for s in squelettes]
    freq = ve.frequences(base)
    veines, isoles = [], []
    for g in regrouper(proche, seuil):
        if len(g) < TAILLE_MIN:
            isoles += [squelettes[i]["id"] for i in g]
            continue
        trio, coh_trio = trio_dans(g, proche, artistes)
        traits = ve.veine([squelettes[i] for i in g], freq, langue=langue)
        veines.append({
            "ids": [squelettes[i]["id"] for i in g],
            "taille": len(g),
            "cohesion": round(cohesion(g, proche), 3),
            "trio": {"ids": [squelettes[i]["id"] for i in trio], "cohesion": coh_trio},
            "traits": traits,
            "nom": ", ".join(t["phrase"] for t in traits[:2]) or None,
        })
    return {"veines": veines, "isoles": isoles, "seuil": round(seuil, 4)}


def tirer(veines, hasard=random):
    """Une veine tirée au sort, les plus grandes plus souvent (la chance est proportionnelle à la taille)."""
    if not veines:
        raise ValueError("aucune veine à tirer")
    return hasard.choices(veines, weights=[v["taille"] for v in veines])[0]
