# Les mots du projet

Mis à jour le samedi 28 novembre 2026. Chaque chose se dit d'une seule façon, partout : dans l'appli, le pitch, les documents et le texte de la pub. On vérifie ici avant d'écrire, et toute décision d'Aurian ou de l'équipe sur un nom entre ici dans le même commit.

## Ce qui est fixé

| Concept | On dit | Ce que ça veut dire | On évite |
| --- | --- | --- | --- |
| Le produit | **Keymotion** : un seul mot, K majuscule (choisi par Aurian le 28 novembre) | | « KeyMotion », « Key Motion », « keymotion » |
| Le squelette | « le squelette du son », « le squelette » | ce qui tient un morceau debout sous son style | « ADN » : c'est le mot de Spotify (SongDNA) |
| Ses couches | **cinq couches**, toujours dans cet ordre : mélodie et gamme, harmonie, basse, rythme, tempo | | un autre nombre (« trois familles ») |
| La veine | « ta veine » (le mot d'Aurian) | ce que les morceaux que tu aimes ont en commun dans leur squelette, plus souvent que chez tout le monde | « profil », « goûts » employés seuls |
| La playlist | « ta playlist de 5 titres » : **3 titres que tu aimes déjà + 2 titres d'artistes émergents** dans ta veine ; dans l'appli : « Your mix » | toujours 3 + 2 | un autre compte de titres |
| Les artistes qui débutent | « artiste émergent », le mot de Deezer Next ; pour expliquer : « qui débute, encore peu connu » | | « petit artiste » |
| Les artistes des 3 titres | « artiste connu » | | « mainstream » à l'écran |
| La pub | « la pub audio » (nom de travail) | la présentation d'un des 2 artistes émergents, dite par une voix Gradium ; dans l'appli, la petite pub sous un titre aimé et le **récap** de fin de playlist | |
| La page de soutien | « la page de soutien » ; dans l'appli d'Eugene, **Verynext** (« Deezer Verynext ») ; Aurian dit aussi « plateforme de rémunération » | là où l'auditeur peut aider l'artiste présenté | |

L'appli est en anglais : ses mots sont « Your mix » et « Create my mix » pour la playlist, « Watch the recap » pour le récap, Verynext pour la page de soutien, et les onglets Music, Search et Verynext. Les documents restent en français.

## La voix

- On tutoie l'auditeur.
- On dit ce qu'on entend, avec des mots simples : « la basse descend marche par marche », pas « mouvement conjoint descendant ».
- On n'invente jamais. Chaque raison vient d'une mesure ou d'une donnée de Deezer ; l'IA ne fait que la dire.
- Les données fictives sont toujours annoncées à l'écran : « Démo : données fictives ».
- Deezer Next est une piste à explorer, pas un partenariat : on n'écrit jamais « en partenariat avec Deezer Next ».

## À choisir

- **Le nom affiché par l'appli.** `app.json` dit encore « Deezer Verynext » : le passer à Keymotion, et garder Verynext pour la page de soutien ?
- **Verynext comme nom de la page de soutien**, à valider par Aurian, et le nom de la pub audio.
- **L'allure de l'appli.** La décision du 26 novembre : s'inspirer du site web de Deezer. L'appli d'Eugene est sombre (fond `#0F0D13`) ; couleurs, typographies et icônes restent à fixer ici.

## Le nom existe déjà ailleurs

Rien de musical en streaming, mais bon à savoir avant de le montrer en public (recherche du 28 novembre) : une [appli Windows qui pilote un clavier lumineux](https://github.com/cebersaban44-rgb/keymotion) ; un [événement au Sénégal](https://keymotion.netlify.app) consacré aux industries culturelles et créatives africaines ; un [artiste](https://music.apple.com/sg/artist/key-motion/1635079933) et un [album](https://music.apple.com/us/album/keymotion/889292902) sur Apple Music.

## Décidé le 28 novembre au soir (Aurian)

- **La mascotte est Mo, la taupe.** La web app s'ouvre sur Mo en train de miner : pioche levée, lampe frontale violette braquée sur une veine de cristaux. Il tient la **carte au trésor** pour Treasure map et la **longue-vue** pour Spyglass. Les poses sont dans `app/web/public/mo/`.
- **Deux parcours**, et leurs noms dans l'appli, en anglais :
  - **Treasure map** (« exploration ciblée », ou « guidée ») : tu choisis 3 titres que tu aimes et ce qui compte pour toi ; Mo creuse vers les titres qui le partagent ;
  - **Spyglass** (« exploration large ») : tu connectes ton compte Deezer ; Mo regarde tes titres favoris, trouve les 3 qui se ressemblent le plus, ta veine, et explore à partir d'elle.

  À l'écran, on ne dit ni « mode » ni « algorithme ».
- **La web app** (`app/web`) porte la démo du pitch ; l'appli Expo d'Eugene reste l'appli téléphone.
