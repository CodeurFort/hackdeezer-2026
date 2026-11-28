# Registre du travail de Claude, pendant le hackathon

Chaque étape a ici une entrée datée, la plus récente en haut. La préparation (24 au 26 novembre) est dans le [registre du dépôt de préparation](https://github.com/CodeurFort/deezer-hackathon-2026/blob/main/REGISTRE.md).

## 28 novembre 2026

### Ouverture du dépôt du hackathon

- **Demande d'Aurian** : un nouveau dépôt pour le code du hackathon, et retirer le code du dépôt de préparation.
- **Pourquoi** : le règlement impose que le code soit écrit pendant le hackathon (règle 3).
- **Fait** : ce dépôt, sans code, avec le README (règles et outils fournis), un `.gitignore` qui bloque les données Deezer, l'audio et les secrets, et ce registre. Dans le dépôt de préparation, les 24 scripts de mesure ont été retirés ; les méthodes, les chiffres et les pièges restent dans sa documentation.
- **Ce que la présentation d'ouverture change pour le projet** :
  - l'API donne les données de l'utilisateur connecté : on peut partir de ses vrais favoris au lieu de lui demander cinq morceaux ;
  - la lecture intégrale est possible avec le compte Premium de l'équipe, mais l'analyse audio reste à faire sur des extraits ou sur ce que le SDK permet de récupérer (à vérifier) ;
  - un corpus de playlists avec métadonnées et embeddings peut servir de catalogue pour les recommandations ;
  - la track 1 donne des exemples (playlists contextuelles, Flow à la voix ou au prompt, bibliothèque qui se range seule), « pas une liste fermée » ;
  - le pitch dure 6 minutes, avec 3 finalistes par track ;
  - parmi les mentors, Clémence Vast (machine learning) cosigne chez Deezer Research les travaux Text2Playlist.
