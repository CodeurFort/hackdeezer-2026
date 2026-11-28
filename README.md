# Hackathon Unaite × Deezer 2026

Le code de l'équipe, écrit pendant le hackathon, du samedi 28 novembre (10 h) au dimanche 29 novembre (12 h), chez Deezer à Paris.

**Track 1 · GenAI, applicatif : hyper-personnalisation**, « une écoute qui s'adapte à chaque personne ». L'évaluation porte sur le pitch (6 minutes) et la démo.

**Le projet** : le squelette du son (titre provisoire). Mélodie, harmonie, basse, rythme et tempo sont mesurés dans les morceaux qu'on aime ; l'auditeur entend ce qui les relie, puis découvre des morceaux qui ont le même squelette. Le concept, les mesures de faisabilité et l'architecture proposée sont dans le dépôt de préparation [`deezer-hackathon-2026`](https://github.com/CodeurFort/deezer-hackathon-2026).

## Les règles qui touchent ce dépôt

- **Tout le code est écrit pendant le hackathon.** Librairies, API et modèles open source autorisés.
- **Le SDK, les API et le jeu de données Deezer sont réservés au hackathon** : ni les kits, ni le corpus de playlists, ni aucune donnée Deezer ne doivent être commités ou publiés. Le `.gitignore` bloque les dossiers de données et les secrets.
- **Rendu** dans le salon « soumissions » du Discord, avant la fin du code, dimanche à midi. Un rendu en retard n'est pas évalué.

## Les outils fournis

D'après la présentation d'ouverture, les accès se récupèrent dans « Mes accès » sur [unaite.deezer.events](https://unaite.deezer.events) :

- **SDK web et mobile** ; lecture intégrale des morceaux avec le compte Premium de l'équipe (Authorization Code + PKCE, scope `all`).
- **API REST et GraphQL** : catalogue (Client Credentials côté serveur) et données de l'utilisateur connecté ; playground sur `localhost:3000/playground` dans le kit.
- **Kits Python et TypeScript** : OAuth, API, lecteur web, et un relais local qui garde les secrets côté serveur.
- **Corpus de playlists** : playlists, titres associés, métadonnées et embeddings.
- **Gradium** : modèles vocaux temps réel.

## Le suivi

Chaque étape est consignée dans le [registre](REGISTRE.md).
