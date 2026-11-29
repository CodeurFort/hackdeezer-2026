"""Le jeu de données de Keymotion : une base SQLite des squelettes, dans engine/cache/ (ignorée par Git).

    python -m keymotion.donnees              # résumé
    python -m keymotion.donnees --recalculer # réapplique les règles du moment à tous les morceaux

Chaque morceau garde ses mesures brutes (de quoi tout recalculer) et ses informations clés en colonnes,
pour pouvoir l'interroger en SQL. Les règles changent ? `recalculer()` remet les colonnes à jour sans réécouter l'audio.
"""
import json
import os
import sqlite3
import threading
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path

from . import squelette

DOSSIER = Path(os.environ.get("KEYMOTION_CACHE", Path(__file__).resolve().parents[1] / "cache"))
_ecriture = threading.Lock()

SCHEMA = """
CREATE TABLE IF NOT EXISTS morceaux (
    id INTEGER PRIMARY KEY,              -- identifiant Deezer du titre
    titre TEXT, artiste_id INTEGER, artiste_nom TEXT,
    version INTEGER NOT NULL,            -- version des mesures : la changer oblige à réécouter
    analyse_le TEXT NOT NULL,
    mesures TEXT NOT NULL,               -- JSON brut : accords, tempo compté, basse, rythme
    -- informations clés, recalculées avec les règles du moment :
    tonalite TEXT, mode TEXT, tonalite_ambigue INTEGER,
    bpm REAL, tempo_ressenti REAL, rythme_harmonique REAL, part_enrichis REAL, suites TEXT,  -- tempo_ressenti : plus rempli
    basse_descentes INTEGER, basse_montees INTEGER, basse_conjoints REAL, basse_sauts REAL,
    kick REAL, caisse REAL, charleston REAL, contretemps REAL, air REAL
);
CREATE TABLE IF NOT EXISTS traits (
    morceau_id INTEGER REFERENCES morceaux(id) ON DELETE CASCADE, trait TEXT,
    PRIMARY KEY (morceau_id, trait)
);
CREATE INDEX IF NOT EXISTS traits_par_nom ON traits(trait);
CREATE TABLE IF NOT EXISTS artistes (id INTEGER PRIMARY KEY, nom TEXT, nb_fan INTEGER, vu_le TEXT);
CREATE TABLE IF NOT EXISTS listes (nom TEXT, morceau_id INTEGER, PRIMARY KEY (nom, morceau_id));
CREATE TABLE IF NOT EXISTS retours (       -- le test d'écoute : quel titre la personne a gardé
    id INTEGER PRIMARY KEY AUTOINCREMENT, quand TEXT, personne TEXT, trait TEXT,
    avec INTEGER, sans INTEGER, garde INTEGER, note TEXT,  -- garde : avec, sans, ou NULL si aucun des deux
    seeds TEXT, similarites TEXT  -- les favoris de la personne, et les ressemblances des deux titres (JSON)
);
"""


def fichier():
    return DOSSIER / "keymotion.sqlite"


@contextmanager
def connexion():
    """Une connexion qui valide à la fin du bloc, puis se ferme (`with sqlite3.connect()` seul ne ferme pas)."""
    DOSSIER.mkdir(parents=True, exist_ok=True)
    c = sqlite3.connect(fichier(), timeout=10)
    try:
        c.row_factory = sqlite3.Row
        c.execute("PRAGMA journal_mode=WAL")
        c.execute("PRAGMA foreign_keys=ON")
        c.executescript(SCHEMA)
        colonnes = {r[1] for r in c.execute("PRAGMA table_info(retours)")}
        for col in ("seeds", "similarites"):  # une base créée avant ces colonnes les reçoit
            if col not in colonnes:
                c.execute(f"ALTER TABLE retours ADD COLUMN {col} TEXT")
        with c:
            yield c
    finally:
        c.close()


def _maintenant():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def _colonnes(s):
    """Les informations clés d'un squelette dérivé, à plat."""
    h, t, b, r = s["harmonie"] or {}, s["tempo"] or {}, s["basse"] or {}, s["rythme"] or {}
    ton = h.get("tonalite") or {}
    return {
        "tonalite": ton.get("nom"), "mode": ton.get("mode"),
        "tonalite_ambigue": None if not ton else int(ton["ambigue"]),
        "bpm": t.get("bpm"), "tempo_ressenti": None,  # abandonné le 28/11 : on garde les deux lectures du tempo
        "rythme_harmonique": h.get("rythme_harmonique"), "part_enrichis": h.get("enrichis"),
        "suites": ",".join(h["suites"]) if h else None,
        "basse_descentes": b.get("descentes"), "basse_montees": b.get("montees"),
        "basse_conjoints": b.get("conjoints"), "basse_sauts": b.get("sauts"),
        "kick": r.get("kick"), "caisse": r.get("caisse"), "charleston": r.get("charleston"),
        "contretemps": r.get("contretemps"), "air": r.get("air"),
    }


def _brut(s):
    """Ce qui coûte à mesurer, et rien de ce que nos règles recalculent."""
    return {k: s.get(k) for k in ("version", "duree", "melodie", "accords", "basse", "rythme", "tempo")}


def _ecrire(c, s):
    cols = _colonnes(s)
    c.execute(
        f"INSERT OR REPLACE INTO morceaux (id, titre, artiste_id, artiste_nom, version, analyse_le, mesures, "
        f"{', '.join(cols)}) VALUES (?, ?, ?, ?, ?, ?, ?, {', '.join('?' * len(cols))})",
        (s["id"], s.get("titre"), (s.get("artiste") or {}).get("id"), (s.get("artiste") or {}).get("nom"),
         s["version"], s.get("analyse_le") or _maintenant(), json.dumps(_brut(s), ensure_ascii=False), *cols.values()))
    c.execute("DELETE FROM traits WHERE morceau_id = ?", (s["id"],))
    c.executemany("INSERT INTO traits VALUES (?, ?)", [(s["id"], t) for t in s["traits"]])


def enregistrer(s):
    """Range un squelette (sortie de squelette.analyser, avec id, titre et artiste)."""
    with _ecriture, connexion() as c:
        _ecrire(c, s)


def _squelette(ligne):
    brut = json.loads(ligne["mesures"])
    return squelette.deriver({**brut, "id": ligne["id"], "titre": ligne["titre"],
                              "artiste": {"id": ligne["artiste_id"], "nom": ligne["artiste_nom"]},
                              "analyse_le": ligne["analyse_le"]})


def lire(id_titre):
    """Le squelette d'un titre avec les règles du moment, ou None s'il n'est pas mesuré dans la version actuelle."""
    with connexion() as c:
        ligne = c.execute("SELECT * FROM morceaux WHERE id = ? AND version = ?", (int(id_titre), squelette.VERSION)).fetchone()
    return _squelette(ligne) if ligne else None


def recalculer():
    """Réapplique les règles du moment à tous les morceaux : colonnes clés et traits."""
    with _ecriture, connexion() as c:
        lignes = c.execute("SELECT * FROM morceaux WHERE version = ?", (squelette.VERSION,)).fetchall()
        for ligne in lignes:
            _ecrire(c, _squelette(ligne))
    return len(lignes)


def noter_artistes(artistes):
    """Garde le nombre de fans vu sur Deezer : c'est lui qui dit qui est émergent."""
    with _ecriture, connexion() as c:
        c.executemany("INSERT OR REPLACE INTO artistes VALUES (?, ?, ?, ?)",
                      [(a["id"], a["name"], a.get("nb_fan"), _maintenant()) for a in artistes])


def fans():
    """{id d'artiste: nombre de fans vu sur Deezer}."""
    with connexion() as c:
        return {r["id"]: r["nb_fan"] for r in c.execute("SELECT id, nb_fan FROM artistes")}


def noms_celebres(fans_min):
    """Les noms (simplifiés) des artistes vus avec au moins fans_min fans : une autre fiche du même nom n'est pas émergente."""
    from .deezer import nom_simple
    with connexion() as c:
        return {nom_simple(r["nom"]) for r in c.execute("SELECT nom FROM artistes WHERE nb_fan >= ?", (fans_min,))}


def definir_liste(nom, ids):
    with _ecriture, connexion() as c:
        c.execute("DELETE FROM listes WHERE nom = ?", (nom,))
        c.executemany("INSERT INTO listes VALUES (?, ?)", [(nom, int(i)) for i in ids])


def liste(nom):
    """Les squelettes d'une liste (par exemple « base », la base de comparaison)."""
    with connexion() as c:
        lignes = c.execute("SELECT m.* FROM listes l JOIN morceaux m ON m.id = l.morceau_id "
                           "WHERE l.nom = ? AND m.version = ?", (nom, squelette.VERSION)).fetchall()
    return [_squelette(l) for l in lignes]


def ajouter_retour(personne, trait, avec, sans, garde, note=None, seeds=None, similarites=None):
    """Une réponse du test : `avec` est le titre le plus proche, `sans` l'autre. Les favoris et les ressemblances
    sont gardés pour que la pondération puisse apprendre ce qui touche chaque personne."""
    if garde not in (avec, sans, None):
        raise ValueError("garde doit être le titre avec le trait, le titre sans, ou null")
    with _ecriture, connexion() as c:
        c.execute("INSERT INTO retours (quand, personne, trait, avec, sans, garde, note, seeds, similarites) "
                  "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
                  (_maintenant(), personne, trait, int(avec), int(sans), garde if garde is None else int(garde), note,
                   None if seeds is None else json.dumps([int(i) for i in seeds]),
                   None if similarites is None else json.dumps(similarites, ensure_ascii=False)))


def bilan_retours():
    """Le test d'écoute : combien de fois la personne a gardé le titre qui partage sa veine."""
    with connexion() as c:
        r = c.execute("SELECT COUNT(*) AS essais, SUM(garde = avec) AS avec, SUM(garde = sans) AS sans, "
                      "SUM(garde IS NULL) AS aucun, COUNT(DISTINCT personne) AS personnes FROM retours").fetchone()
    return {k: r[k] or 0 for k in ("essais", "avec", "sans", "aucun", "personnes")}


def resume():
    with connexion() as c:
        n = c.execute("SELECT COUNT(*) FROM morceaux WHERE version = ?", (squelette.VERSION,)).fetchone()[0]
        traits = {r["trait"]: r["n"] for r in c.execute(
            "SELECT trait, COUNT(*) AS n FROM traits GROUP BY trait ORDER BY n DESC")}
        artistes = c.execute("SELECT COUNT(*) FROM artistes").fetchone()[0]
        listes = {r["nom"]: r["n"] for r in c.execute("SELECT nom, COUNT(*) AS n FROM listes GROUP BY nom")}
    return {"morceaux": n, "artistes": artistes, "listes": listes, "traits": traits, "test_ecoute": bilan_retours()}


def morceaux_avec(trait, fans_max=None, limite=50):
    """Les morceaux qui ont un trait ; avec fans_max, seulement ceux d'artistes sous ce nombre de fans."""
    requete = ("SELECT m.id, m.titre, m.artiste_nom, a.nb_fan, m.bpm, m.tonalite FROM traits t "
               "JOIN morceaux m ON m.id = t.morceau_id LEFT JOIN artistes a ON a.id = m.artiste_id "
               "WHERE t.trait = ? AND m.version = ?")
    params = [trait, squelette.VERSION]
    if fans_max is not None:
        requete += " AND a.nb_fan < ?"
        params.append(fans_max)
    with connexion() as c:
        return [dict(r) for r in c.execute(requete + " ORDER BY m.titre LIMIT ?", (*params, limite))]


def importer_json(dossier=None):
    """Reprend les squelettes rangés en fichiers JSON par la première version du moteur."""
    dossier = Path(dossier or DOSSIER)
    n = 0
    for f in sorted(dossier.glob("*.json")):
        if f.name == "base.json":
            definir_liste("base", json.loads(f.read_text()))
            continue
        s = json.loads(f.read_text())
        if s.get("version") == squelette.VERSION and "erreur" not in s:
            enregistrer(squelette.deriver(s))
            n += 1
    return n


if __name__ == "__main__":
    import sys

    if "--recalculer" in sys.argv:
        print(f"{recalculer()} morceaux recalculés")
    if "--importer" in sys.argv:
        print(f"{importer_json()} morceaux importés des fichiers JSON")
    print(json.dumps(resume(), ensure_ascii=False, indent=1))
