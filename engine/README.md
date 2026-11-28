# Le moteur de Keymotion

**Il écoute l'extrait de 30 secondes de chaque morceau que tu aimes, mesure son squelette, trouve ta veine, puis choisit deux titres d'artistes émergents qui la partagent, et dit pourquoi.**

Première version, écrite pendant le hackathon le 28 novembre 2026. Sur les 5 titres où Aurian avait entendu « la basse descend » pendant la préparation, le moteur retrouve seul ce trait, à 5 sur 5, alors que seulement 17 % des 100 titres du classement Deezer l'ont.

## Comment ça marche

```mermaid
flowchart TB
    A["L'appli<br/>POST /playlist (tes titres)"] --> S["serveur.py<br/>l'API HTTP"]
    S -->|titres, artistes proches, top| D["deezer.py<br/>API publique Deezer"]
    S --> C["cache.py<br/>3 processus d'analyse"]
    C <--> B[("donnees.py<br/>le jeu de données SQLite")]
    C -->|extrait de 30 s, effacé après| Q["squelette.py<br/>harmonie, basse, rythme, tempo, gamme"]
    S --> V["veine.py<br/>ta veine, les réglages, le choix des 2 émergents, les raisons"]
    V --> R["Réponse : 5 titres Deezer<br/>3 que tu aimes + 2 émergents, avec leurs raisons"]
```

1. **Tes titres** : le serveur lit chaque titre sur Deezer, et ne compte qu'une fois deux versions du même morceau.
2. **Les candidats** : les artistes proches des tiens selon Deezer, plus les proches des 6 moins suivis d'entre eux. On garde ceux qui ont moins de 100 000 fans, et jamais tes propres artistes, même sous une autre fiche du même nom. Pour chacun, on prend son titre le plus écouté, 16 au plus.
3. **Les squelettes** : chaque extrait est téléchargé, mesuré, puis effacé. Les mesures entrent dans le jeu de données : la deuxième fois, c'est instantané.
4. **Ta veine** : les traits que tes titres ont plus souvent que la base de comparaison, au point que le hasard l'expliquerait mal.
5. **Le choix** : chaque candidat marque des points pour chaque trait de ta veine qu'il partage, plus un bonus de proximité (tempo ressenti, air, contretemps). On prend les 2 meilleurs, de 2 artistes différents. Les 3 titres aimés sont ceux qui portent le plus ta veine.

## Les fichiers

| Fichier | Son rôle | Ses fonctions principales |
| --- | --- | --- |
| [`keymotion/squelette.py`](keymotion/squelette.py) | mesurer un extrait | `analyser(chemin)` donne tout le squelette ; `mesurer_accords` (lv-chordia), `mesurer_temps` (Beat This!), `decrire_harmonie`, `decrire_basse`, `decrire_rythme`, `decrire_tempo` ; `traits(squelette)` ; `deriver(squelette)` recalcule ce qui dépend de nos règles |
| [`keymotion/veine.py`](keymotion/veine.py) | comprendre et choisir | `veine(seeds, freq)`, `frequences(base)`, `hasard(k, n, p)`, `profil`, `proximite`, `lire_commande(texte)`, `appliquer(candidats, …, reglages)`, `playlist(…)`, `paires_test(…)`, `raisons(…)` |
| [`keymotion/donnees.py`](keymotion/donnees.py) | le jeu de données SQLite | `enregistrer`, `lire`, `recalculer` (réapplique les règles à tous les morceaux), `liste`, `definir_liste`, `noter_artistes`, `morceaux_avec(trait, fans_max)`, `ajouter_retour`, `bilan_retours`, `resume`, `importer_json` |
| [`keymotion/cache.py`](keymotion/cache.py) | ne mesurer qu'une fois | `squelettes(titres)` analyse en parallèle ce qui manque dans le jeu de données |
| [`keymotion/deezer.py`](keymotion/deezer.py) | parler à Deezer | `appel` (8 requêtes par seconde au plus, nouvel essai sur l'erreur de quota), `titre`, `proches`, `top`, `classement`, `telecharger`, `nom_simple` |
| [`keymotion/serveur.py`](keymotion/serveur.py) | l'API pour l'appli | `candidats_emergents`, `choisir_artistes`, `dedoublonner`, `construire_base`, les routes |
| [`tests/`](tests/) | 32 tests, sans audio : la logique (26) et le jeu de données (6) | `python -m unittest discover -s tests` |

## Les cinq couches du squelette

| Couche | Ce qu'on mesure | Comment | Statut |
| --- | --- | --- | --- |
| Mélodie et gamme | la gamme : majeur ou mineur | à partir de la tonalité trouvée dans les accords | la mélodie elle-même (notes seules, appoggiatures) n'est pas encore mesurée |
| Harmonie | la tonalité ; les degrés ; les suites (IV–V–I, ii–V–I, cadence rompue V–vi, bVII–IV–I, boucle I–V–vi–IV, années 50 I–vi–IV–V, cadence andalouse, iv emprunté) ; les accords qui descendent ; la part d'accords enrichis ; le rythme harmonique en temps | lv-chordia lit les accords ; une table de poids par degré choisit la tonalité ; les boucles se cherchent aussi dans la tonalité majeure relative | solide sur les accords simples |
| Basse | les descentes et montées de 4 notes pas à pas, la part de pas conjoints, de sauts, de chromatisme | le son sous 200 Hz, une note par temps | descente validée à l'oreille sur 5 titres sur 5 |
| Rythme | la densité de kick, de caisse claire et de charleston ; les contretemps ; l'air | les attaques de 3 bandes de fréquences posées sur une grille de 16 pas par mesure | bon pour distinguer les styles |
| Tempo | le tempo compté et le tempo ressenti | Beat This! ; au-delà de 130, le ressenti est la moitié | juste sur les références ; le ressenti reste une estimation |

Une mesure impossible vaut `null` : « non mesuré », jamais « absent ». Un titre sans basse audible ne compte pas comme « basse qui ne descend pas ».

## Le jeu de données

Chaque morceau analysé entre dans `engine/cache/keymotion.sqlite`, que Git ignore et qu'on supprimera après le hackathon (règle 4). Le 28 novembre à 15 h 30, il contient 120 morceaux et 172 artistes.

| Table | Ce qu'elle contient |
| --- | --- |
| `morceaux` | une ligne par titre Deezer : les mesures brutes (accords, tempo compté, basse, rythme), et les informations clés en colonnes (`tonalite`, `mode`, `bpm`, `tempo_ressenti`, `rythme_harmonique`, `part_enrichis`, `suites`, `basse_descentes`, `basse_conjoints`, `contretemps`, `air`…) |
| `traits` | un trait par ligne (`basse_descend`, `boucle_pop`…), pour chercher vite |
| `artistes` | le nombre de fans vu sur Deezer |
| `listes` | la base de comparaison (`base`) |
| `retours` | le test d'écoute : la paire proposée et le titre gardé (ou aucun) |

Les colonnes clés dépendent de nos règles : quand une règle change, `python -m keymotion.donnees --recalculer` les remet à jour, sans réécouter l'audio. Le serveur le fait à chaque démarrage. Exemple de question :

```sql
-- les titres d'artistes à moins de 100 000 fans dont la basse descend, du plus lent au plus rapide
SELECT m.titre, m.artiste_nom, a.nb_fan, m.tempo_ressenti FROM traits t
JOIN morceaux m ON m.id = t.morceau_id JOIN artistes a ON a.id = m.artiste_id
WHERE t.trait = 'basse_descend' AND a.nb_fan < 100000 ORDER BY m.tempo_ressenti;
```

## Ta veine, le calcul

Un trait entre dans ta veine s'il est présent dans au moins 2 de tes titres et au moins la moitié, et si le hasard l'expliquerait au plus une fois sur cinq. Le hasard se calcule avec la loi binomiale, à partir de la part du trait dans la base de comparaison (les 100 premiers titres du classement Deezer). Le poids d'un trait vaut `−log10(hasard)`, plafonné à 3 : plus un trait est rare, plus il compte.

## Les réglages

`lire_commande("Garde cette basse, essaie quelque chose de plus lent")` donne `{"garder": ["basse"], "tempo": "plus_lent", "air": null}`. Les réglages possibles :
- garder un trait de ta veine, couche par couche ;
- plus lent ou plus rapide que ton tempo ressenti (10 % d'écart) ;
- plus aéré ou plus dense.

Un réglage qui ne laisserait pas 2 titres est relâché, et la réponse le dit (`"tenu": false`). Cette version comprend la phrase par des règles. Une IA peut remplir le même format à partir de n'importe quelle phrase.

## Les priorités de l'auditeur

Dans l'appli, l'écran « What should the new songs share with yours? » laisse l'auditeur classer les couches en rangées. Plus une rangée est haute, plus elle compte ; deux couches de la même rangée comptent autant ; une couche hors du classement vaut 0. L'appli en tire des poids dont la somme vaut 1, avec les poids du centroïde de rang (Barron et Barrett, 1996) :

| Classement | Poids |
| --- | --- |
| rythme et basse dans la même rangée | 0,5 et 0,5 |
| rythme, puis basse | 0,75 et 0,25 |
| rythme, puis basse et harmonie, puis tempo | 0,52, 0,21, 0,21, 0,06 |

Les couches qu'on peut classer sont celles qui sont mesurées : la gamme, l'harmonie, la basse, le rythme et le tempo. La mélodie et le timbre (les instruments) ne le sont pas encore.

Avec des poids, `veine.playlist` ne score plus par la veine seule : chaque candidat reçoit une ressemblance de 0 à 1 par couche (`veine.similarites`), et son score est la somme pondérée (`veine.score_pondere`).
- **Gamme** : la part de tes titres qui ont la même couleur, majeure ou mineure.
- **Harmonie** : la part des suites de ta veine qu'il partage, la part d'accords enrichis, la vitesse des changements d'accords.
- **Basse** : la part des traits de basse de ta veine qu'il partage ; les pas conjoints, les sauts, le chromatisme.
- **Rythme** : la densité de kick, de caisse claire et de charleston, les contretemps, l'air.
- **Tempo** : le tempo ressenti, comparé en rapport.

Une couche non mesurée vaut 0,5 : ni ressemblante, ni différente. Les raisons commencent par les couches mises en haut. Sans poids, rien ne change.

## L'API

| Route | Entrée | Sortie |
| --- | --- | --- |
| `GET /sante` | | `{"ok": true, "base": 100, "emergent_max": 100000}` |
| `POST /playlist` | `{"seeds": [ids Deezer], "commande": "…"}` ou `"reglages": {…}` ; en option `"poids": {"rythme": 0.75, "basse": 0.25}` | `veine`, `profil`, `reglages`, `poids`, `tracks` (5 objets `Track` Deezer, avec `emerging`, `raisons` et, pour les émergents, `similarites`), `candidats_analyses`, `duree_s` |
| `POST /squelette` | `{"ids": [ids Deezer]}` | le squelette de chaque titre |
| `POST /test-ecoute` | `{"seeds": [ids Deezer]}` | pour chaque trait de ta veine, deux titres proches dont un seul a le trait |
| `POST /retour` | `{"personne": "P1", "trait": "basse_descend", "avec": id, "sans": id, "garde": id ou null}` | le bilan du test d'écoute ; 400 si `garde` n'est pas un titre de la paire |
| `GET /retours` | | `{"essais", "avec", "sans", "aucun", "personnes"}` |
| `GET /donnees` | | le résumé du jeu de données : morceaux, artistes, fréquence de chaque trait, bilan du test |
| `GET /donnees/trait?nom=basse_descend&emergents=1` | | les morceaux qui ont ce trait, d'artistes émergents si `emergents=1` |

```bash
curl -X POST localhost:8787/playlist -d '{"seeds": [4273247042, 3757199932, 4358409682, 4382329891, 4049283551], "commande": "garde cette basse, plus lent"}'
```

Les objets `tracks` ont la forme du type `Track` de l'appli (`app/mobile/src/lib/deezer.ts`), avec en plus `raisons`, une liste de phrases. Le CORS est ouvert pour l'appli web. Pour un téléphone, il faut l'adresse de l'ordinateur sur le même Wi-Fi, port 8787.

## Brancher l'appli

Dans l'appli d'Eugene, le point de branchement est `recommend(seeds)` dans `app/mobile/src/lib/recommend.ts`. Le moteur renvoie déjà des `Track` au bon format. À coller, puis à vérifier avec `npm run typecheck` :

```ts
// app/mobile/src/lib/deezer.ts, dans le type Track :
  /** Ce que le titre partage avec tes morceaux, en mots simples (moteur Keymotion). */
  raisons?: string[];

// app/mobile/src/lib/recommend.ts
const MOTEUR = process.env.EXPO_PUBLIC_KEYMOTION_MOTEUR; // par exemple http://192.168.1.20:8787

export async function recommend(seeds: Track[]): Promise<Track[]> {
  if (MOTEUR) {
    try {
      const res = await fetch(`${MOTEUR}/playlist`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ seeds: seeds.map((t) => t.id) }),
      });
      if (res.ok) return (await res.json()).tracks;
    } catch {
      // Moteur injoignable (appli en ligne, autre réseau) : on garde le bouche-trou ci-dessous.
    }
  }
  return recommendSansMoteur(seeds); // l'actuel corps de recommend(), renommé
}
```

Pour la commande « garde cette basse, plus lent », envoyer `{"seeds": [...], "commande": texte}` à la même route. Les raisons sont dans `track.raisons` : à afficher sous les titres émergents.

## Lancer

```bash
cd engine
uv venv --python 3.12 .venv && uv pip install --python .venv/bin/python -r requirements.txt
.venv/bin/python -m unittest discover -s tests          # 26 tests, sans audio
.venv/bin/python -m keymotion.serveur --base 100        # une fois : la base de comparaison, 3 à 4 minutes
.venv/bin/python -m keymotion.serveur                   # http://localhost:8787
```

Réglables par variables d'environnement :
- `KEYMOTION_EMERGENT_MAX` (100 000 fans par défaut) ;
- `KEYMOTION_CANDIDATS` (16) ;
- `KEYMOTION_PROCESSUS` (3) ;
- `KEYMOTION_CACHE` (`engine/cache/`).

Le cache contient nos mesures, qui viennent des extraits Deezer : il est ignoré par Git et se supprime après le hackathon, comme le reste.

## Ce qui a été vérifié, le 28 novembre

- **Les 26 tests passent.** Ils couvrent aussi les cas interdits : un réglage impossible est relâché, une couche non mesurée ne compte pas, un même artiste sous deux fiches n'est retenu qu'une fois.
- **8 extraits de référence** :
  - Stand by Me sort la suite des années 50, en la majeur ;
  - Despacito et Let It Be sortent la boucle pop ;
  - Get Lucky sort si mineur, ré, fa♯ mineur, mi, à 115 bpm ;
  - Hit the Road Jack et Fille à Papa sortent une basse qui descend ;
  - les tempos sont justes : 73, 88, 115, 120.
- **Les 5 titres validés à l'oreille** :
  - la veine sort « la basse descend » à 5 sur 5 ;
  - les émergents proposés sont 1D1R « Balade » (10 742 fans) et Lori McKenna « People Get Old » (1 651 fans) ;
  - « garde cette basse, plus lent » propose Lori McKenna et Dylan Gossett « Coal » ;
  - 58 s la première fois, 6 s ensuite.

## Limites connues

- La mélodie, les appoggiatures et le type de basse (808, reese) ne sont pas encore mesurés.
- Les boucles de 4 accords sont rarement reconnues : 2 % du classement. Il faut tomber pile sur 4 accords de suite, et un accord mal lu casse la boucle.
- La tonalité confond parfois un morceau et sa relative : Someone Like You est lu en fa♯ mineur.
- Le tempo ressenti est une estimation. Il n'y a pas de trait « rapide », car au-delà de 130 on ne sait pas trancher entre le tempo compté et sa moitié.
- Les candidats viennent des artistes proches selon Deezer, pas encore du jeu de données d'Unaite.
- **« Émergent » veut dire « peu suivi sur Deezer », pas « qui débute ».** Kacey Musgraves (81 981 fans) et Lainey Wilson (58 498), stars de la country américaine, passent sous le seuil de 100 000. Le rang de popularité de Deezer ne les distingue pas non plus : 644 504 pour Kacey Musgraves, contre 708 113 pour Fallon et 943 762 pour miki (Deezer Next). Pour la démo, `KEYMOTION_EMERGENT_MAX=50000`, et on vérifie à la main les 2 artistes proposés. Plus tard : un signal extérieur à Deezer, par exemple le nombre de langues de Wikipédia qui ont une page sur l'artiste.
- Dans le test d'écoute, le genre n'est pas contrôlé : une paire peut mélanger rap et country.

## Les pièges qui ont déjà mordu

- **Beat This!** renvoie les temps puis les premiers temps de mesure : le tableau le plus long est celui des temps.
- **lv-chordia** :
  - il veut des chemins absolus ;
  - il écrit sur la sortie standard et la sortie d'erreur ;
  - `chord_recognition` recharge 5 modèles à chaque appel : garder une `LVChordiaSession`.
- **Deezer** :
  - au-delà d'environ 10 requêtes par seconde, il renvoie une erreur de quota ;
  - un même artiste peut avoir plusieurs fiches (deux « Vacra ») ;
  - un même morceau peut avoir plusieurs identifiants (trois « LES DIAMANTS DE BOKASSA »).

  Comparer par `nom_simple`, jamais seulement par identifiant.
- **Une règle changée sur un seul exemple casse les cas validés.** Exiger deux descentes de basse, pour écarter un Despacito supposé faux positif, écartait 4 des 5 titres validés à l'oreille. Après chaque changement de règle, on relance les titres validés.
- **Python** : une `lambda` créée dans une boucle lit ses variables au moment de l'appel. Il faut les figer en argument par défaut (`lambda c, sens=sens: …`).
