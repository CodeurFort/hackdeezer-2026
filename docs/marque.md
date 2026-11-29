# Les mots du projet

Mis à jour le samedi 28 novembre 2026. Chaque chose se dit d'une seule façon, partout : dans l'appli, le pitch, les documents et le texte de la pub. On vérifie ici avant d'écrire, et toute décision d'Aurian ou de l'équipe sur un nom entre ici dans le même commit.

## Ce qui est fixé

| Concept | On dit | Ce que ça veut dire | On évite |
| --- | --- | --- | --- |
| Le produit | **Keymotion** : un seul mot, K majuscule (choisi par Aurian le 28 novembre) | | « KeyMotion », « Key Motion », « keymotion » |
| Le squelette | « le squelette du son », « le squelette » | ce qui tient un morceau debout sous son style | « ADN » : c'est le mot de Spotify (SongDNA) |
| Ses couches | **cinq couches**, toujours dans cet ordre : mélodie et gamme, harmonie, basse, rythme, tempo | | un autre nombre (« trois familles ») |
| La veine | « ta veine » (le mot d'Aurian) | ce que les morceaux que tu aimes ont en commun dans leur squelette, plus souvent que chez tout le monde | « profil », « goûts » employés seuls |
| La playlist | « ta playlist » ; dans la web app : « Your mix » (Treasure map) et « What Mo found » (Spyglass). **Treasure map : tes titres (de 1 à 3) + 2 titres d'artistes émergents** dans ta veine. **Spyglass : 5 titres d'artistes émergents, et aucun que tu connais déjà** | la carte garde tes titres comme repères ; la longue-vue part déjà de tes favoris, elle ne te les repasse pas (décidé par Aurian le 28 novembre au soir) | « ta playlist de 5 titres », « 3 + 2 » |
| Les artistes qui débutent | « artiste émergent », le mot de Deezer Next ; pour expliquer : « qui débute, encore peu connu » | | « petit artiste » |
| Les artistes de tes titres | « artiste connu » | | « mainstream » à l'écran |
| La pub | « la pub audio » (nom de travail) ; à l'écran de la web app : « Mo is introducing … » | la présentation d'un artiste émergent, dite par une voix Gradium (celle choisie par Eugene), avec seulement ce qui est mesuré ; dans la web app, juste avant son premier titre ; dans l'appli d'Eugene, la petite pub après un titre aimé et le **récap** de fin de playlist | |
| La page de soutien | « la page de soutien » ; dans l'appli d'Eugene, **Verynext** (« Deezer Verynext ») ; Aurian dit aussi « plateforme de rémunération » | là où l'auditeur peut aider l'artiste présenté | |

L'appli est en anglais : ses mots sont « Your mix » et « Create my mix » pour la playlist, « Connect Deezer » et « Save to Deezer » pour le compte Deezer (la Spyglass part de tes titres likés sur Deezer), « Watch the recap » pour le récap, Verynext pour la page de soutien, et les onglets Music, Search, Verynext et Stats (renommé par Eugene le 29 novembre ; c'était Settings). Les documents restent en français.

## La voix

- On tutoie l'auditeur.
- On dit ce qu'on entend, avec des mots simples : « la basse descend marche par marche », pas « mouvement conjoint descendant ».
- On n'invente jamais. Chaque raison vient d'une mesure ou d'une donnée de Deezer ; l'IA ne fait que la dire.
- Les données fictives sont toujours annoncées à l'écran : « Démo : données fictives ».
- Deezer Next est une piste à explorer, pas un partenariat : on n'écrit jamais « en partenariat avec Deezer Next ».

## À choisir

- **Le nom affiché par l'appli** : tranché, c'est Keymotion (`app.json`) ; Verynext reste le nom de la page de soutien et de son onglet.
- **Verynext comme nom de la page de soutien**, à valider par Aurian, et le nom de la pub audio.
- **L'allure de l'appli.** La décision du 26 novembre : s'inspirer du site web de Deezer. L'appli d'Eugene est sombre (fond `#0F0D13`) ; couleurs, typographies et icônes restent à fixer ici.

## Le nom existe déjà ailleurs

Rien de musical en streaming, mais bon à savoir avant de le montrer en public (recherche du 28 novembre) : une [appli Windows qui pilote un clavier lumineux](https://github.com/cebersaban44-rgb/keymotion) ; un [événement au Sénégal](https://keymotion.netlify.app) consacré aux industries culturelles et créatives africaines ; un [artiste](https://music.apple.com/sg/artist/key-motion/1635079933) et un [album](https://music.apple.com/us/album/keymotion/889292902) sur Apple Music.

## Décidé le 28 novembre au soir (Aurian)

- **La mascotte est Mo, la taupe.** La web app s'ouvre sur Mo en train de miner : pioche levée, lampe frontale violette braquée sur une veine de cristaux. Il tient la **carte au trésor** pour Treasure map et la **longue-vue** pour Spyglass. Les poses sont dans `app/web/public/mo/`.
- **Deux parcours**, et leurs noms dans l'appli, en anglais :
  - **Treasure map** (« exploration ciblée », ou « guidée ») : tu choisis de 1 à 3 titres que tu aimes (un seul suffit) ; ce qui compte pour toi, Mo l'apprend de tes gestes ; Mo creuse vers les titres qui le partagent ;
  - **Spyglass** (« exploration large ») : tu connectes ton compte Deezer ; Mo regarde tes titres favoris, trouve les 3 qui se ressemblent le plus, ta veine, et explore à partir d'elle. Elle vise large : 5 artistes émergents, et aucun titre que tu connais déjà.

  À l'écran, on ne dit ni « mode » ni « algorithme ».
- **La web app** (`app/web`) a porté la démo du pitch le 28 novembre au soir (remplacé à 23 h 20, ci-dessous).
- **Remplacé à 23 h 20 (Aurian) : l'appli d'Eugene devient la base**, son interface telle quelle, avec Mo comme mascotte (« elle fait moins vibe codé »). C'est une fusion : la structure d'Eugene, et ce que la web app avait de mieux (la carte au trésor, l'accueil Keymotion, les cartes gemmes des artistes émergents avec leurs raisons et « Support », les polices). Les deux parcours **gardent leurs noms et leurs poses : Treasure map (Mo tient sa carte) et Spyglass (Mo à la longue-vue)**. Les deux animations du tableau d'Aurian montrent ce que Mo fait pendant chaque parcours : il trie des gemmes pour la carte (d'un tas de toutes les couleurs, un petit tas d'une seule), il creuse un tunnel, un sac de gemmes sur le dos, pour la longue-vue (des gemmes de couleurs différentes et de même forme : des styles différents, le même squelette). Sur le tableau, « cohérence » et « exploration » décrivent les parcours ; ce ne sont pas des noms (corrigé par Aurian le 29 novembre à 0 h). Mo apparaît à l'ouverture (il mine), pendant que le moteur cherche (la scène du parcours) et quand un écran est vide (il tient sa carte). L'onglet **Settings** montre ce que Mo a appris de l'oreille de l'auditeur, sans aucune question. **Mo appelle** (29 novembre, demande d'Aurian) : une notification « Mo is calling », puis une conversation en direct où il aide à choisir un des deux parcours ; « Talk to Mo » le rappelle. Sa voix est la sienne (dessinée pour lui : chaleureuse, un peu rauque, joueuse) et change avec son humeur ; ses six humeurs ont chacune une couleur du squelette : curious (bleu), excited (rose), warm (orange), playful (violet), proud (turquoise), calm (bleu lavande). Il parle comme un ami, une ou deux phrases à la fois, et n'invente rien hors du canon.
- **Sur téléphone (Aurian, 29 novembre, 6 h)** : Mo est **la mascotte à habiller** d'Eugene, dessinée à plat à son image (quatre poses, trois pelages Classic, Night et Gold, des accessoires pour la tête, les yeux et le cou ; l'écran s'appelle « Dress Mo ») : la 3D en défilant dans une appli de streaming, « c'est un peu too much ». La 3D garde l'ouverture, l'appel et le navigateur. **Les deux parcours montrent leur outil**, une carte au trésor et une longue-vue sur fond blanc, sans Mo (il est déjà dans la bannière). La bannière « Your mix » dit exactement ce que contient le mix : « Your 2 songs, then 2 artists just starting out. » ; « Talk to Mo » est dans la barre du titre ; Mo n'appelle qu'après avoir laissé découvrir l'appli.
- **Le mot Keymotion dans l'appli (Aurian, 29 novembre)** : la police de l'appli, Bricolage Grotesque ExtraBold, telle quelle, avec deux détails : **le t garde sa forme de lettre, sa barre devient une lame de pioche courbe**, et **le point du i est une gemme taillée**, dans le dégradé du cristal (bleu, violet, rose). Pas d'éclats. Une vraie pioche qui frappait la gemme a été essayée (commit de 6 h 57), puis écartée par Aurian : « le t d'avant était mieux, plus pro ». Le dessin se refait avec `app/mobile/scripts/keymotion-word.py`. Pas de barre fixe au-dessus de l'accueil : le nom défile avec la page.
- **La bannière « Your mix »** (Eugene, 29 novembre, validé par Aurian) : derrière Mo, cinq veines de minerai, une par couche du squelette et dans sa couleur, qui s'allument avec le titre qui joue ; Mo reste immobile devant.
- **Plus d'écran de préférences** (Aurian, 23 h 15) : les gens ne veulent pas réfléchir ; Mo apprend ce qui compte pour l'auditeur d'après ses gestes, sans rien lui demander (réécoute depuis le début, durée d'écoute, like, ajout à sa playlist ; quitter un titre en moins de 10 secondes compte contre).
- **La voix de Mo** : avant le premier titre d'un artiste émergent, Mo le présente avec la voix Gradium d'Eugene, en ne disant que ce qui est mesuré (son nom, ses fans, la première raison, le titre) ; « Skip to the song » passe au titre.
- **Verynext dans la web app** : « Support » sur chaque artiste émergent ouvre sa page, jusqu'au soutien, avec les objectifs, paliers et chiffres de l'appli d'Eugene ; « Demo » est écrit à l'écran, et aucun paiement n'est pris. Chaque objectif de démo a sa photo (Eugene, 29 novembre) : une illustration IA, dite à l'écran (« AI illustration »), jamais présentée comme une photo de l'artiste ; le bouton reste « Support ».
