# Les ressources Deezer et Unaite

Vérifié le samedi 28 novembre 2026 à 13 h 30. Ce qu'on nous fournit, comment l'ouvrir et à quoi ça va nous servir. Aucun secret ici : les codes et identifiants restent hors du dépôt.

## Ouvrir nos accès

1. **Le lot de l'équipe existe déjà.** Aurian l'a créé sur Discord avec la commande `/acces creer`. Le bot lui a donné un **code d'équipe** et un **mot de passe des ressources**. On ne crée pas de deuxième lot.
2. **Chaque membre ouvre [Mes accès équipe](https://unaite.deezer.events/redeem).** Il tape le mot de passe des ressources, puis le code d'équipe. Demande-les à Aurian en message privé, jamais dans un salon ni dans le dépôt.
3. **Chacun signe son document papier à l'accueil.** Il n'y a aucun formulaire en ligne à remplir.

## Ce qu'il y a dedans

| Ressource | À quoi elle sert | État |
| --- | --- | --- |
| Connexion « Authorization Code + PKCE » | connecter un auditeur à son compte Deezer, interroger Pipe, lire la musique avec le SDK ; aucun secret dans le navigateur | prête |
| Connexion « client credentials » | interroger le catalogue depuis notre serveur, sans utilisateur | prête |
| Compte Deezer Premium de l'équipe | se connecter dans l'appli et lire les morceaux en entier | prêt |
| Fichier `.env` des kits | les identifiants de connexion, à poser à la racine du kit | prêt |
| Jeton JFrog | installer les SDK Deezer (paquets npm `@deezer/…`) | prêt, **expire le 30 novembre à 17 h 06** |
| Code de crédit Gradium | utiliser les voix de Gradium pour la pub audio | **pas attribué à notre équipe : à demander au staff** |
| Documentation intégrée | 21 pages de référence, en anglais | ouverte |
| Tous nos accès | ce qui précède | jusqu'au 1er décembre à 0 h |

Chez Aurian, ces accès sont rangés dans `prive/unaite/`, un dossier que Git ignore et que seule sa session peut lire. Le `.npmrc` téléchargé contient le jeton JFrog en clair : il ne doit jamais être commité, et le `.gitignore` le bloque.

## Les kits de départ

Deux kits font la même chose : connexion Deezer, recherche de titres, lecteur, terrain d'essai GraphQL et renouvellement de la session. Ils sont publics et ne contiennent aucun secret : [Python (Flask)](https://github.com/PaulCailly/unaite-deezer-sample-python) et [TypeScript](https://github.com/PaulCailly/unaite-deezer-sample-typescript), version 1.1.1.

1. Télécharger le ZIP du kit choisi et suivre son README.
2. Poser le `.env` de l'équipe à la racine du kit.
3. Installer les dépendances et lancer l'appli sur `http://localhost:3000`. La recherche et la connexion marchent sans SDK.
4. Pour lire les morceaux, définir `JFROG_TOKEN` dans le terminal et installer le SDK comme l'explique le README.
5. Se connecter avec le compte Premium et choisir un titre.

Le terrain d'essai GraphQL est sur `http://localhost:3000/playground` une fois connecté. Attention : les *mutations* (les requêtes qui écrivent) modifient vraiment le compte connecté. Il existe aussi des kits iOS et Android ; on n'en a pas besoin.

## Les règles de connexion, à ne pas contourner

- **L'adresse de retour est exactement `http://localhost:3000/callback`.** Un autre port, `127.0.0.1` ou un site hébergé ne marchent pas sans exception enregistrée par le staff. La démo tourne donc sur un ordinateur, avec un seul kit lancé à la fois.
- **Le scope est `all`.** Un ancien jeton garde ses anciens droits : en cas de refus, se reconnecter.
- **Jamais de secret dans le navigateur.** Le navigateur parle à notre petit serveur local, qui parle à Deezer : c'est aussi ce qui évite les blocages CORS. Pas de proxy ouvert à n'importe quelle adresse.
- **Les gros traitements se coordonnent avec le staff.** C'est notre cas si on interroge beaucoup le catalogue pour le jeu de données.

## Les API

| Besoin | Ce qu'on utilise | À savoir |
| --- | --- | --- |
| Chercher des titres, des artistes, leur nombre de fans | la Simple API, avec la connexion « client credentials » depuis le serveur | pas d'utilisateur, donc pas de favoris |
| Lire les favoris d'un auditeur, créer une playlist dans son compte | Pipe, l'API GraphQL de Deezer (`https://pipe.deezer.com/api`), avec le jeton de l'auditeur | une réponse 200 peut contenir des erreurs : toujours lire le champ `errors` |
| Lire un morceau en entier | le SDK Player (8.8.6) et le SDK Auth (3.0.2) | compte Premium, licence média, et un clic de l'auditeur pour démarrer |
| Extraits de 30 secondes à analyser | l'API publique Deezer | une dizaine de requêtes par seconde au plus |

## La documentation intégrée

Les [21 pages de référence](https://unaite.deezer.events/reference), copiées le 24 novembre, s'ouvrent avec le mot de passe de l'événement. Celles qui comptent pour nous :

| Page | Pour quoi faire |
| --- | --- |
| User Personal library management | lire les titres favoris de l'auditeur (étape 1 du parcours) |
| Playlist management | créer la playlist de 5 titres dans son compte |
| Music search, Artist | retrouver les titres des artistes émergents sur Deezer |
| Personalised Recommendations, Onboarding for instant reco, Smart Track List Features, Infinite Streams | ce que Deezer sait déjà recommander : à comparer avec notre veine |
| GraphQL API | la forme exacte des requêtes Pipe |

## Le jeu de données (plateforme Unaite)

Il est sur une plateforme séparée, [hackdeezer.unaite.fr](https://hackdeezer.unaite.fr/info). Ses accès sont gérés par le staff Unaite : **le code d'équipe Deezer ne sert pas à s'y connecter**. Le guide de Deezer invite les deux tracks à le télécharger.

| Fichier | Contenu |
| --- | --- |
| `playlists/train/` | des playlists complètes : titre, nombre de morceaux, d'artistes, de fans, et la liste ordonnée des morceaux |
| `playlists/test-input/` | les 7 000 playlists de test du Data Challenge |
| `tracks/tracks_metadata-*` | pour chaque morceau : titre, album, artiste, extrait des paroles, **rang de popularité** (1 = le moins écouté, 1 000 000 = le plus écouté, 0 = sans classement) et **empreinte d'écoute** |
| `embeddings-audio/` | l'**empreinte audio** de chaque morceau, à télécharger à part |

- Les identifiants des morceaux sont anonymisés : pour retrouver un morceau sur Deezer, on cherche son titre et son artiste.
- Les liens de téléchargement durent 3 heures ; chaque morceau de fichier fait environ 340 Mo.
- **À faire** : demander au staff Unaite (Rémi) l'accès de l'équipe à la plateforme.

## Après le hackathon

On supprime tout ce que Deezer nous a fourni : le jeu de données, les kits, les SDK, les identifiants, le dossier `prive/`. Ensuite seulement, chacun signe l'annexe de suppression. On ne la signe pas à l'accueil le premier jour.

## Sur place

Le réseau Wi-Fi est `DZ-Guest` ; son mot de passe est dans le guide technique. En cas de problème, on donne au staff l'équipe, l'étape, l'heure et le message d'erreur, jamais un mot de passe ni un jeton.

Sources : le [guide technique](https://unaite.deezer.events/docs) et l'espace « Mes accès équipe », réservés aux participants ; les [conditions de participation](https://unaite.deezer.events/conditions) ; la [page d'information du Data Challenge](https://hackdeezer.unaite.fr/info).
