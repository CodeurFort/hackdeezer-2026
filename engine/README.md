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
2. **Les candidats** : les artistes proches des tiens selon Deezer, plus les proches des 6 moins suivis d'entre eux. On garde ceux qui ont moins de 50 000 fans, et jamais tes propres artistes, même sous une autre fiche du même nom. Pour chacun, on prend son titre le plus écouté, 16 au plus.
3. **Les squelettes** : chaque extrait est téléchargé, mesuré, puis effacé. Les mesures entrent dans le jeu de données : la deuxième fois, c'est instantané.
4. **La ressemblance, couche par couche** : pour chaque candidat, une note de 0 à 1 par couche (harmonie, basse, rythme, tempo, gamme), comparée à l'ensemble de tes titres.
5. **Le choix** : le score est la moyenne pondérée de ces cinq notes. **Au point zéro, chaque couche compte autant**, puisqu'on ne sait pas encore ce qui touche chaque personne. La pondération de l'équipe peut envoyer d'autres poids. On prend les 2 meilleurs, de 2 artistes différents. Les 3 titres aimés sont ceux qui représentent le mieux ton squelette.
6. **Ta veine** (les traits rares chez toi) ne sert plus au classement, seulement à dire pourquoi.

## Les fichiers

| Fichier | Son rôle | Ses fonctions principales |
| --- | --- | --- |
| [`keymotion/squelette.py`](keymotion/squelette.py) | mesurer un extrait | `analyser(chemin)` donne tout le squelette ; `mesurer_accords` (lv-chordia), `mesurer_temps` (Beat This!), `decrire_harmonie`, `decrire_basse`, `decrire_rythme`, `decrire_tempo` ; `traits(squelette)` ; `deriver(squelette)` recalcule ce qui dépend de nos règles |
| [`keymotion/veine.py`](keymotion/veine.py) | comprendre et choisir | `mesures(squelette)`, `echelles(base)`, `profil_complet(seeds)`, `similarites(titre, profil, echelles)`, `normaliser_poids(poids)`, `note(similarites, poids)`, `playlist(…, poids)`, `paires_test(…, poids)`, `raisons(…)` ; et pour les explications : `veine(seeds, freq)`, `frequences(base)`, `hasard(k, n, p)`, `lire_commande(texte)`, `appliquer(…)` |
| [`keymotion/donnees.py`](keymotion/donnees.py) | le jeu de données SQLite | `enregistrer`, `lire`, `recalculer` (réapplique les règles à tous les morceaux), `liste`, `definir_liste`, `noter_artistes`, `morceaux_avec(trait, fans_max)`, `ajouter_retour`, `bilan_retours`, `resume`, `importer_json` |
| [`keymotion/cache.py`](keymotion/cache.py) | ne mesurer qu'une fois | `lancer(titres)` demande les analyses sans les attendre : une analyse déjà demandée n'est pas refaite, et la demande la plus récente passe devant ; `squelettes(titres)` les attend |
| [`keymotion/deezer.py`](keymotion/deezer.py) | parler à Deezer | `appel` (8 requêtes par seconde au plus, nouvel essai sur l'erreur de quota, réponses gardées 10 minutes en mémoire), `titre`, `proches`, `top`, `classement`, `telecharger`, `nom_simple` |
| [`keymotion/serveur.py`](keymotion/serveur.py) | l'API pour l'appli | `candidats_emergents`, `choisir_artistes`, `dedoublonner`, `construire_base`, les routes |
| [`tests/`](tests/) | 128 tests, sans audio : la logique (65, dont les pannes réseau et la voix), le compte Deezer (18, dont la playlist écrite par Maxence), la Spyglass (15), les veines des favoris (13), le jeu de données (7), Mo au téléphone (6), la file d'analyse et le partage des demandes (4) | `python -m unittest discover -s tests` |

## Les cinq couches du squelette

| Couche | Ce qu'on mesure | Comment | Statut |
| --- | --- | --- | --- |
| Mélodie et gamme | la gamme : majeur ou mineur | à partir de la tonalité trouvée dans les accords | la mélodie elle-même (notes seules, appoggiatures) n'est pas encore mesurée |
| Harmonie | la tonalité ; les degrés ; les suites (IV–V–I, ii–V–I, cadence rompue V–vi, bVII–IV–I, boucle I–V–vi–IV, années 50 I–vi–IV–V, cadence andalouse, iv emprunté) ; les accords qui descendent ; la part d'accords enrichis ; le rythme harmonique en temps | lv-chordia lit les accords ; une table de poids par degré choisit la tonalité ; les boucles se cherchent aussi dans la tonalité majeure relative | solide sur les accords simples |
| Basse | les descentes et montées de 4 notes pas à pas, la part de pas conjoints, de sauts, de chromatisme | le son sous 200 Hz, une note par temps | descente validée à l'oreille sur 5 titres sur 5 |
| Rythme | la densité de kick, de caisse claire et de charleston ; les contretemps ; l'air | les attaques de 3 bandes de fréquences posées sur une grille de 16 pas par mesure | bon pour distinguer les styles |
| Tempo | le tempo compté | Beat This! ; 60 divisé par l'écart moyen entre deux temps, sans les écarts à plus de 25 % de l'écart habituel (un temps manqué) | juste sur les références ; un morceau se lit compté ou à moitié, et la ressemblance accepte les deux lectures |

Une mesure impossible vaut `null` : « non mesuré », jamais « absent ». Un titre sans basse audible ne compte pas comme « basse qui ne descend pas ».

## Le jeu de données

Chaque morceau analysé entre dans `engine/cache/keymotion.sqlite`, que Git ignore et qu'on supprimera après le hackathon (règle 4). Le 28 novembre à 17 h 06, il contient 173 morceaux et 489 artistes.

| Table | Ce qu'elle contient |
| --- | --- |
| `morceaux` | une ligne par titre Deezer : les mesures brutes (accords, tempo compté, basse, rythme), et les informations clés en colonnes (`tonalite`, `mode`, `bpm`, `rythme_harmonique`, `part_enrichis`, `suites`, `basse_descentes`, `basse_conjoints`, `contretemps`, `air`…) |
| `traits` | un trait par ligne (`basse_descend`, `boucle_pop`…), pour chercher vite |
| `artistes` | le nombre de fans vu sur Deezer |
| `listes` | la base de comparaison (`base`) |
| `retours` | le test d'écoute : la paire proposée et le titre gardé (ou aucun) |

Les colonnes clés dépendent de nos règles : quand une règle change, `python -m keymotion.donnees --recalculer` les remet à jour, sans réécouter l'audio. Le serveur le fait à chaque démarrage. Exemple de question :

```sql
-- les titres d'artistes à moins de 50 000 fans dont la basse descend, du tempo compté le plus lent au plus rapide
SELECT m.titre, m.artiste_nom, a.nb_fan, m.bpm FROM traits t
JOIN morceaux m ON m.id = t.morceau_id JOIN artistes a ON a.id = m.artiste_id
WHERE t.trait = 'basse_descend' AND a.nb_fan < 50000 ORDER BY m.bpm;
```

## La ressemblance et les poids

C'est le contrat avec le code de pondération de l'équipe.

- **Une note par couche**, de 0 (rien à voir) à 1 (pareil). On compare les mesures du candidat à la médiane de tes titres :
  - harmonie : durée des accords, part d'accords enrichis, suites, accords qui descendent ;
  - basse : descentes, montées, pas conjoints, sauts, chromatisme ;
  - rythme : kick, caisse claire, charleston, contretemps, air ;
  - tempo : le tempo compté, en octaves, dans la lecture la plus proche de tes titres (le tempo, sa moitié ou son double), avec 0,15 octave de pénalité quand il faut changer de lecture ;
  - gamme : majeur ou mineur.

  Une couche non mesurée vaut `null` : elle ne compte ni pour ni contre.
- **Toutes les mesures sur la même échelle.** Chaque écart est rapporté à l'écart habituel de cette mesure dans la base de comparaison (`echelles`). C'est ce qui donne un sens à « chaque couche compte autant » : sinon, une différence de tempo en battements par minute écraserait une différence de proportion.
- **Les poids**, toujours ramenés à une somme de 1 (le moteur renvoie ceux qu'il a utilisés) :
  - sans poids, ou avec que des zéros, chaque couche vaut 0,2 : c'est le point zéro, pour l'auditeur qui ne sait pas ce qu'il aime dans un son ;
  - avec des poids, une couche absente vaut 0 : `"poids": {"rythme": 0.75, "basse": 0.25}` ne regarde que le rythme et la basse ;
  - `POST /playlist`, `POST /listening-test` et `POST /similarities` les acceptent. Une couche inconnue ou un poids négatif sont refusés (400), avant tout appel à Deezer.
- **Ce que le moteur renvoie** :
  - chaque titre de `/playlist` porte son `score` et ses `similarites`, couche par couche ;
  - `POST /similarities {"seeds": [...], "ids": [...]}` note n'importe quels titres, par exemple ceux qu'un auditeur a aimés ou passés ;
  - chaque réponse du test d'écoute garde, dans la table `retours`, les favoris de la personne (`seeds`) et les ressemblances des deux titres (`similarites`).

  C'est de quoi apprendre, personne par personne, quelle couche la touche le plus.

## Les priorités de l'auditeur

L'idée et l'écran sont de Vadim. Dans l'appli, l'écran « What should the new songs share with yours? » laisse l'auditeur classer les couches en rangées, sans lui montrer l'algorithme. Plus une rangée est haute, plus elle compte ; deux couches de la même rangée comptent autant ; une couche hors du classement vaut 0. L'appli en tire les poids par la méthode des centroïdes de rang (Barron et Barrett, 1996), dans `app/mobile/src/lib/priorities.ts` :

| Classement | Poids |
| --- | --- |
| rythme et basse dans la même rangée | 0,5 et 0,5 |
| rythme, puis basse | 0,75 et 0,25 |
| rythme, puis basse et harmonie, puis tempo | 0,52, 0,21, 0,21 et 0,06 |

- **Rien de classé** : l'appli n'envoie pas de poids, et chaque couche compte autant. C'est la règle d'Aurian : on ne suppose pas ce qui touche une personne.
- **Les raisons suivent l'ordre choisi** : pour chaque couche classée, de la plus haute à la plus basse, un trait de ta veine s'il y en a un, sinon sa ressemblance ; puis les autres traits de ta veine. Une couche hors du classement n'est pas citée pour sa ressemblance.

## Ta veine, le calcul

Un trait entre dans ta veine s'il est présent dans au moins 2 de tes titres et au moins la moitié, et si le hasard l'expliquerait au plus une fois sur cinq. Le hasard se calcule avec la loi binomiale, à partir de la part du trait dans la base de comparaison (les 100 premiers titres du classement Deezer). Le poids d'un trait vaut `−log10(hasard)`, plafonné à 3 : plus un trait est rare, plus il est cité en premier dans les raisons. Depuis le 28 novembre à 16 h 45, la veine ne sert plus au classement, à la demande d'Aurian : elle supposait que le trait rare est celui qui touche la personne, et un seul trait pouvait écraser tout le reste. La basse pesait trois fois plus que le reste pour ses 5 titres.

## Les réglages

`lire_commande("Garde cette basse, essaie quelque chose de plus lent")`, ou en anglais « Keep this bass, try something slower », donne `{"garder": ["basse"], "tempo": "plus_lent", "air": null}`. Les réglages possibles :
- garder un trait de ta veine, couche par couche ;
- plus lent ou plus rapide que tes titres : le tempo compté, au moins 10 % sous ou au-dessus de leur médiane ;
- plus aéré ou plus dense.

Un réglage qui ne laisserait pas 2 titres est relâché, et la réponse le dit (`"tenu": false`). Cette version comprend la phrase par des règles, en français et en anglais ; avec `"langue": "en"`, les raisons et les réglages sont rendus en anglais. Une IA peut remplir le même format à partir de n'importe quelle phrase.

## L'API

| Route | Entrée | Sortie |
| --- | --- | --- |
| `GET /health` | | `{"ok": true, "base": 100, "emergent_max": 50000, "voix": true}` (`voix` : la clé Gradium est-elle là ?) |
| `POST /playlist` | `{"seeds": [1 à 3 ids Deezer], "langue": "fr" ou "en", "commande": "…", "poids": {…}, "n_emergents": 2}` ou `"reglages": {…}`. `n_emergents` (1 à 10, 2 par défaut) est le plafond de candidats classés | `veine`, `profil`, `poids`, `reglages`, `tracks` (titres choisis analysés, puis candidats analysés classés, objets Deezer avec `emerging`, `raisons`, `score`, `similarites`), `stats` (facultatif), `candidats_analyses`, `duree_s` |
| `POST /warmup` | `{"ids": [1 à 40 ids Deezer]}` | lance les analyses de titres et de candidats sans les attendre |
| `POST /clusters` | `{"ids": [1 à 40 ids Deezer], "seuil": 0.9}` | les veines formées par des titres qui se ressemblent |
| `POST /similarities` | `{"seeds": [ids], "ids": [ids], "poids": {…}}` | pour chaque titre de `ids` : `score` et `similarites`, couche par couche |
| `POST /analysis` | `{"ids": [ids Deezer]}` | le squelette de chaque titre |
| `POST /listening-test` | `{"seeds": [ids Deezer], "poids": {…}}` | une paire « squelette » et des paires « couche », voir le test d'écoute |
| `POST /feedback` | `{"personne": "P1", "trait": "squelette", "avec": id, "sans": id, "garde": id ou null, "seeds": [ids], "similarites": {…}}` | le bilan du test d'écoute ; 400 si `garde` n'est pas un titre de la paire |
| `GET /feedback` | | `{"essais", "avec", "sans", "aucun", "personnes"}` |
| `GET /dataset` | | le résumé du jeu de données : morceaux, artistes, fréquence de chaque trait, bilan du test |
| `GET /dataset/trait?nom=basse_descend&emergents=1` | | les morceaux qui ont ce trait, d'artistes émergents si `emergents=1` |
| `GET /test` | | la page du test d'écoute |
| `GET /search?q=…` | | la recherche Deezer, pour la page du test (destination fixe, lecture seule) |
| `GET /mo/call` | | Mo au téléphone (`keymotion/mo.py`) : `{"signed_url": "wss://…"}`, l'adresse signée d'une seule conversation avec l'agent vocal ElevenLabs ; la clé reste ici. 503 si Mo n'est pas installé (`ELEVENLABS_API_KEY`, `ELEVENLABS_AGENT_ID`), 502 si ElevenLabs refuse |
| `GET /voice?text=…` | | la phrase dite par Gradium (WAV), 600 caractères au plus, gardée dans `cache/voix/`. 400 si le texte manque, 503 sans `GRADIUM_API_KEY`, 502 si Gradium échoue |
| `GET /artists/<id>` | | `{"artiste": {id, name, picture_xl, picture_big, nb_fan}, "titres": [ses 5 titres les plus écoutés, avec extrait]}` : la page Verynext de la web app |
| `GET /account` | | `{"configure": bool, "connecte": bool}` : la Spyglass est-elle prête, l'auditeur connecté ? |
| `GET /account/login` | | redirige vers Deezer (PKCE, scope `all`) ; Deezer revient sur `GET /callback`, qui pose la session (un cookie) et renvoie vers `/spyglass` |
| `GET /account/mobile/login` | `?defi=…` | lance la connexion mobile avec le défi de l'appli |
| `POST /account/mobile` | `{"code": "…", "verificateur": "…"}` | échange le code à usage unique contre la session mobile |
| `POST /account/logout` | | ferme la session Deezer |
| `POST /spyglass` | `{"langue": "en", "n_emergents": 5, "poids": {…}}` | `{"fouille": id}` : la Spyglass démarre en arrière-plan |
| `POST /account/playlist` | `{"titre": "…", "description": "…", "ids": [1 à 100 ids Deezer]}` | écrit la playlist dans le compte Deezer connecté (Maxence, testé sur le compte de l'équipe), titres dans l'ordre donné : `{"id", "lien"}`. Chaque appel crée une nouvelle playlist, **publique** ; 401 sans connexion |
| `GET /spyglass/<id>` | | où en est la fouille (`etape`, `fait`, `total`, `favoris_total`, `pochettes`), puis `resultat` (la playlist, `trio`, `favoris`) ou `erreur` ; seule la session qui l'a lancée la lit |

Les anciens chemins français restent des alias sans redirection ; les champs JSON existants et l'adresse OAuth `/callback` ne changent pas. Déployer le moteur et les nouvelles règles du proxy avant les clients ; appliquer les mêmes limites aux routes payantes et à leurs alias.

La même demande à `POST /playlist` partage le calcul en cours ou un résultat de moins de 10 minutes avec au moins un émergent. Un mix sans émergent n'est pas gardé : les analyses en cours peuvent alimenter une demande suivante.

Le mix attend les analyses des candidats pendant au plus `budget_s` secondes (8 par défaut, de 1 à 60), une fois les fiches Deezer et les analyses des titres choisis prêtes. Seuls les candidats analysés à temps sont classés. Les `stats` sont des lignes `{layer, label, detail}` en anglais ; `layer` est `scale`, `chords`, `bass`, `rhythm` ou `tempo`. Elles résument les mesures disponibles des titres choisis analysés, jamais les candidats ni les poids de ressemblance.

```bash
curl -X POST localhost:8787/playlist -d '{"seeds": [4273247042, 3757199932, 4358409682], "commande": "garde cette basse, plus lent"}'
```

Les objets `tracks` ont la forme du type `Track` de l'appli (`app/mobile/src/lib/deezer.ts`), avec en plus `raisons`, une liste de phrases. Le CORS est ouvert pour l'appli web. Pour un téléphone, il faut l'adresse de l'ordinateur sur le même Wi-Fi, port 8787.

## La Spyglass : tes favoris Deezer

Pour la web app (`app/web`), demandée par Aurian le 28 novembre. Le moteur fait le petit serveur que la doc de l'événement demande : le navigateur ne voit aucun secret, et ne parle qu'au serveur de la web app, qui fait suivre au moteur.

1. **La connexion** (`compte.py`) suit le kit de l'événement : Authorization Code + PKCE (S256), scope `all`, retour sur `http://localhost:3000/callback`, un état à usage unique, et le jeton renouvelé avant qu'il expire. L'identifiant de l'appli Deezer vient de l'environnement (`DEEZER_CLIENT_ID`), jamais du dépôt.
2. **Les favoris** : `me { favorites { rawTracks { id favoritedAt } } }` sur Pipe, l'API GraphQL de Deezer. Une réponse 200 qui porte des erreurs est une erreur. Le moteur garde les 40 plus récents (`KEYMOTION_FAVORIS`).
3. **L'écoute** : leurs extraits sont analysés comme les autres titres, quelques secondes pour un titre jamais entendu, rien ensuite.
4. **Ta veine** (`veine.trio`) : chaque paire de favoris est notée dans les deux sens, toutes couches à égalité ; le trio retenu est celui dont la paire la moins proche est la plus proche possible, avec trois artistes différents quand c'est possible.
5. **L'exploration** part de ce trio, comme `/playlist` (`composer`).

Pas encore essayée avec un vrai compte Deezer, le 28 novembre à 20 h 38 : il faut s'y connecter dans un navigateur, sur `http://localhost:3000/spyglass`.

Pour la connexion sur téléphone, enregistrer `https://abracadabra.whimbean.com/deezer/callback` auprès de Deezer, puis affecter exactement cette URL à `DEEZER_MOBILE_REDIRECT_URI` et inclure `deploy/deezer-account.caddy` dans le site Caddy. Le retour HTTPS et les routes de compte doivent pointer vers la même instance du moteur (sessions en mémoire). Le téléphone revient par `keymotion://deezer-return` avec un code à usage unique ; seul le téléphone qui a lancé la connexion peut l'échanger contre une session. Le navigateur local garde son retour actuel.

## Le test d'écoute

La page `http://localhost:8787/test` fait passer le test proposé par Codex : est-ce que les gens gardent le titre qui partage leur veine ?

1. La personne se donne un repère (P1, P2… jamais son vrai nom) et choisit 3 à 5 morceaux qu'elle aime vraiment.
2. Le moteur prépare des paires sur **tout le squelette** (`POST /listening-test`), chacune de deux titres d'artistes émergents du même voisinage (genre proche) :
   - **la paire « squelette »** : le titre le plus proche de tout son squelette, chaque couche comptant autant, face au plus éloigné. Elle teste l'idée entière ;
   - **les paires « couche »** : deux titres qui se ressemblent partout sauf sur une couche (la basse, le tempo…). Elles disent quelle couche touche cette personne : c'est la matière de la pondération.

   Aucun titre ne sert dans deux paires.
3. Elle écoute « Titre A » et « Titre B » **à l'aveugle**, dans un ordre tiré au hasard, et garde l'un des deux, ou aucun.
4. **Après son choix seulement**, la page révèle lequel était le plus proche de ses favoris, et sur quoi.
5. Chaque réponse entre dans la table `retours`, et l'écran final montre le bilan de toutes les personnes (`GET /feedback`).

Si les gens reconnaissent la ressemblance mais gardent souvent l'autre titre, Codex propose de changer le point de départ du produit : laisser l'auditeur montrer le passage qu'il aime, puis chercher autre chose avec ça.

## Brancher l'appli

L'appli appelle déjà le moteur (`recommend.ts`, variable `EXPO_PUBLIC_ENGINE_URL`). Le correctif vérifié qui ajoute les raisons en anglais et la commande « Remix », avec sa configuration, est dans [`brancher-l-appli.md`](brancher-l-appli.md).

## Lancer

```bash
cd engine
uv venv --python 3.12 .venv && uv pip install --python .venv/bin/python -r requirements.txt
.venv/bin/python -m unittest discover -s tests          # 128 tests, sans audio
.venv/bin/python -m keymotion.mo --installer --env ../prive/ia.env   # une fois : la voix, le savoir, les outils et l'agent de Mo au téléphone
.venv/bin/python -m keymotion.serveur --base 100        # une fois : la base de comparaison, 3 à 4 minutes
.venv/bin/python -m keymotion.serveur                   # http://localhost:8787
```

Réglables par variables d'environnement :
- `KEYMOTION_EMERGENT_MAX` (50 000 fans par défaut) ;
- `KEYMOTION_CANDIDATS` (16) ;
- `KEYMOTION_PROCESSUS` (3) ;
- `KEYMOTION_CACHE` (`engine/cache/`) ;
- `ELEVENLABS_API_KEY` et `ELEVENLABS_AGENT_ID` (Mo au téléphone ; dans `prive/ia.env`, lus sans les afficher ; l'identifiant de l'agent y est écrit par `python -m keymotion.mo --installer`), `MO_VOICE_ID` (la voix dessinée pour lui), `MO_LLM` (`gemini-2.5-flash`).
- `GRADIUM_API_KEY` (la voix de Mo ; à lire dans `prive/ia.env` sans l'afficher, voir `app/web/README.md`), `GRADIUM_VOICE_ID` (la voix d'Eugene par défaut), `GRADIUM_SESSIONS` (2 : la limite de Gradium par clé).

Le cache contient nos mesures, qui viennent des extraits Deezer : il est ignoré par Git et se supprime après le hackathon, comme le reste.

## Démo sur le VPS

`sh engine/deploy/deploy.sh` déploie le moteur complet sur `ssh ionos`, dans le service `keymotion-full` (port 8788 en loopback). Le script réutilise le Python et les modèles du VPS, initialise l'état avec une sauvegarde SQLite privée et conserve cet état entre versions. Il vérifie `/health` avant de modifier Caddy. Le moteur historique sur `/playlist` et le serveur média Kubernetes restent en place.

- API de l'appli : `https://abracadabra.whimbean.com/engine` (vérifier `/engine/health`). L'option `--public-demo` expose uniquement les routes utiles à l'appli et limite les requêtes coûteuses. Ces quotas partagés conviennent à une démo, pas à un service public en production.
- Gradium est configuré à partir du secret du serveur média. Pour l'appel, renseigner `ELEVENLABS_API_KEY` et `ELEVENLABS_AGENT_ID` dans `/etc/keymotion-full.env` (mode `0600`), puis redémarrer `keymotion-full`.
- Pour Deezer, ajouter `DEEZER_CLIENT_ID` et `DEEZER_MOBILE_REDIRECT_URI=https://abracadabra.whimbean.com/deezer/callback` à ce même fichier, après avoir enregistré l'adresse exacte côté Deezer. Les routes de compte `/deezer` utilisent le même processus que `/engine`. Garder les journaux d'accès Caddy désactivés sur ce site : le callback transporte un code OAuth.

## Ce qui a été vérifié, le 28 novembre

- **Les 81 tests passent** (21 h 30). Les 15 nouveaux du soir : les raisons au singulier avec un seul titre, la voix (clé absente, texte refusé, une phrase fabriquée une fois, un 200 qui n'est pas un son, jamais plus de 2 voix à la fois, nouvel essai quand Gradium est plein) et les pannes réseau (Deezer, l'extrait, la connexion, Gradium, le serveur qui répond toujours). Chacun échoue sans son correctif.
- **Un seul titre suffit** : « Phone, Keys, Wallet » seul donne Larry Fleet et Lauren Alaina, avec des raisons au singulier (« The same tempo as your song (97%) »). La veine reste ce que plusieurs titres partagent : avec un seul titre, elle est vide, et les raisons viennent de la ressemblance couche par couche.
- **La voix** : Gradium rend un WAV de 9,6 s en 4,5 s, relu ensuite en 0,02 s ; 5 voix demandées ensemble arrivent toutes, 2 par 2.
- **Les 66 tests du midi passent toujours.** Ils couvrent aussi les cas interdits : un réglage impossible est relâché, une couche non mesurée ne compte ni pour ni contre, un même artiste sous deux fiches n'est retenu qu'une fois, un poids inconnu ou négatif est refusé, et les poids changent le classement dans les deux sens. Pour le tempo : il reste précis malgré l'arrondi de Beat This! et un temps manqué, il ne donne aucun trait, et deux lectures d'un même tempo se ressemblent. Pour les priorités : l'ordre choisi change le titre retenu dans les deux sens, les raisons suivent cet ordre, et tout classer à égalité revient au point zéro. Pour la mémoire des réponses de Deezer : un même appel ne repart pas, une copie est rendue, on redemande après 10 minutes, et ce qui a expiré est oublié.
- **8 extraits de référence** :
  - Stand by Me sort la suite des années 50, en la majeur ;
  - Despacito et Let It Be sortent la boucle pop ;
  - Get Lucky sort si mineur, ré, fa♯ mineur, mi, à 115 bpm ;
  - Hit the Road Jack et Fille à Papa sortent une basse qui descend ;
  - les tempos sont justes : 73, 88, 115, 120.
- **Les 5 titres validés à l'oreille** :
  - la veine sort « la basse descend » à 5 sur 5 ;
  - à poids égaux, les émergents proposés sont 1D1R « Balade » (score 0,761) et JEY BROWNIE « GTB » (0,703) ; avec un poids de 5 sur la basse, « GTB » (0,742) et Jason Isbell « If We Were Vampires » (0,732) passent devant ;
  - « garde cette basse, plus lent » propose Lori McKenna « People Get Old » (81) et Dylan Gossett « Coal » (103), contre 125 pour ses titres ;
  - 58 s la première fois, 6 s ensuite.
- **Le tempo, après le correctif de 17 h** : plus aucun titre n'est étiqueté « lent », et la playlist à poids égaux n'a pas bougé.
- **Les priorités, après la fusion avec la branche de Vadim** :
  - sans classement, chaque couche vaut 0,2 et la playlist ne change pas ;
  - rythme puis basse donne « Balade » (0,782) et « If We Were Vampires » (0,777), avec une première raison sur le rythme ;
  - basse puis rythme donne « If We Were Vampires » (0,787) et « Coal » (0,747) ;
  - une couche inconnue est refusée en 0,0 s, avant Deezer.
- **La mémoire des réponses de Deezer** (proposée par un coéquipier) : la même requête `/playlist` prend 12 à 16 s sans elle, 0,1 s au deuxième appel avec elle, pour les mêmes titres.

## Limites connues

- La mélodie, les appoggiatures et le type de basse (808, reese) ne sont pas encore mesurés.
- Les boucles de 4 accords sont rarement reconnues : 2 % du classement. Il faut tomber pile sur 4 accords de suite, et un accord mal lu casse la boucle.
- La tonalité confond parfois un morceau et sa relative : Someone Like You est lu en fa♯ mineur.
- Beat This! compte parfois un morceau à moitié ou au double. Dans le jeu de données, 17 titres sont comptés sous 70 et 8 au-dessus de 165 : de vraies ballades, mais sans doute aussi des lectures à moitié ou au double. La ressemblance accepte les deux lectures. Les commandes « plus lent » et « plus rapide », elles, comparent les tempos comptés : un titre compté à moitié peut y passer pour lent. Pour la même raison, le tempo ne donne aucun trait.
- Les titres analysés avant le 28 novembre à 17 h (les 173 du jeu de données à cette heure) gardent un tempo arrondi, à 2 ou 3 % près : l'audio n'est pas gardé, il faudrait tout réécouter. Les titres analysés ensuite ont un tempo précis.
- Les candidats viennent des artistes proches selon Deezer, pas encore du jeu de données d'Unaite.
- Les réponses de Deezer sont gardées 10 minutes en mémoire, et un lien d'extrait vaut 15 minutes (mesuré le 28 novembre). L'appli redemande un lien frais au moment de jouer ; la page du test d'écoute, elle, joue ceux du moteur : écouter une paire dans les 5 minutes.
- **« Émergent » veut dire « peu suivi sur Deezer », pas « qui débute ».** Kacey Musgraves (81 981 fans) et Lainey Wilson (58 498), stars de la country américaine, passaient sous l'ancien seuil de 100 000. Le rang de popularité de Deezer ne les distingue pas non plus : 644 504 pour Kacey Musgraves, contre 708 113 pour Fallon et 943 762 pour miki (Deezer Next). Aurian a fixé le seuil à 50 000 le 28 novembre ; on vérifie quand même à la main les 2 artistes proposés. Plus tard : un signal extérieur à Deezer, par exemple le nombre de langues de Wikipédia qui ont une page sur l'artiste.
- Dans le test d'écoute, le genre est approché par le voisinage d'artistes, pas mesuré. Si aucun titre du même voisinage ne convient, la paire prend le plus proche ailleurs, et le signale (`meme_voisinage: false`).
- `/voice` (alias `/voix`) consomme du crédit Gradium ; `/mo/call` (alias `/mo/appel`) donne accès à l'agent ElevenLabs. Ne pas exposer ces routes sans contrôle d'accès ou garde-fous de débit et de quota côté serveur.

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
- **Le titre le plus écouté d'un artiste peut être un featuring sur le morceau d'une star.** « HELLO (feat. JEY BROWNIE & Josman) » est un titre de Guy2Bezbar (566 981 fans). Le moteur le prenait pour celui d'un émergent, et lui collait les 18 461 fans de l'invité. On ne garde qu'un titre dont le candidat est l'artiste principal (`titre_de`).
- **Un extrait a refusé une fois de se lancer dans le navigateur de test, sans que ce soit reproduit.** La page remet alors l'icône sur « lecture » et dit pourquoi, au lieu de faire croire qu'un silence se joue.
- **Une règle changée sur un seul exemple casse les cas validés.** Exiger deux descentes de basse, pour écarter un Despacito supposé faux positif, écartait 4 des 5 titres validés à l'oreille. Après chaque changement de règle, on relance les titres validés.
- **Le même défaut sur le tempo.** « Au-delà de 130, le tempo ressenti est la moitié » venait d'un seul exemple, Someone Like You (136, vécu à 68). La règle divisait par 2 le tempo de 31 titres sur les 100 de la base, et faisait dire « lent » à Beat It (136) et à Timber (130). Un coéquipier l'a vu : « le tempo divisé par 2 ». La préparation avait pourtant conclu qu'il faut accepter les deux lectures. Le moteur ne choisit plus : la ressemblance compare dans la lecture la plus proche. La colonne `tempo_ressenti` existe encore, mais reste vide.
- **Beat This! pose ses temps sur une grille de 1/50 de seconde.** L'écart médian entre deux temps tombait donc en escalier (130,4 ; 136,4 ; 142,9) : 173 titres, mais 43 tempos différents seulement. La moyenne des écarts proches de l'écart habituel n'a pas ce défaut.
- **Comparer deux tempos dans la lecture la plus proche inverse parfois le sens.** 81 face à 125 se relit 162, donc « plus rapide ». Les commandes « plus lent » et « plus rapide » comparent les tempos comptés tels quels.
- **Deux sens pour une couche absente des poids.** Le moteur lui donnait 1 ; l'écran de Vadim n'envoie que les couches classées, et compte 0 pour les autres. Branchés tels quels, « rythme puis basse » partait avec 1 pour l'harmonie, le tempo et la gamme, contre 0,75 et 0,25 : l'ordre de l'auditeur était inversé. Dès qu'un poids est envoyé, une couche absente vaut 0.
- **Une erreur réseau qui n'est pas traduite ferme la connexion sans réponse.** Une poignée de main TLS trop lente chez Deezer levait `URLError`, que le serveur n'attrapait pas : le navigateur recevait « other side closed ». Le même défaut vivait dans le retour de la connexion Deezer (`compte._poster`) et dans le téléchargement d'un extrait, qui faisait tomber tout le lot d'analyse. Toute panne réseau devient maintenant l'erreur de son module (`ErreurDeezer` après un second essai, `ErreurCompte`, `ErreurVoix`, avec la même famille `PANNES`), un extrait injoignable n'est qu'une erreur de ce titre, et le serveur répond toujours (500 en dernier recours). Tout nouvel appel réseau suit la même règle.
- **Gradium ne fabrique que 2 voix à la fois par clé.** Au-delà, il répond 400 « Concurrency limit exceeded: 2 active sessions ». Le moteur fait attendre les suivantes (`voix.SESSIONS`) et réessaie si une autre appli occupe la clé (le serveur d'Eugene utilise la même).
- **Un 200 ne prouve pas qu'on a un son** : la voix n'est gardée que si c'est un vrai WAV (`RIFF…WAVE`), sinon une erreur serait servie comme un son, pour toujours.
- **Python** : une `lambda` créée dans une boucle lit ses variables au moment de l'appel. Il faut les figer en argument par défaut (`lambda c, sens=sens: …`).
