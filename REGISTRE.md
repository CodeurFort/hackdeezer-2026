# Registre du travail de Claude, pendant le hackathon

Chaque étape a ici une entrée datée, la plus récente en haut. La préparation (24 au 26 novembre) est dans [`docs/preparation/registre.md`](docs/preparation/registre.md).

## 29 novembre 2026

### La branche d'Eugene fusionnée ; « Dig again » (10 h 04 – 10 h 45)

- **Demande d'Aurian** : « fais le merge avec Eugene comme on dit sur GitHub ; il va présenter sa version de l'appli, mais garde ce qu'on avait et prends ce qu'il a fait de bien qu'on peut ajouter aussi, juste pour qu'il voie qu'on a fusionné ».
- **Fait** : une vraie fusion (`git merge`), qui garde le contenu de `main` : sur GitHub, sa branche `desloppify` apparaît fusionnée, et le message de la fusion dit ce qui a été repris (l'onglet Stats, les titres de la carte, les veines de la bannière, le mix à 8 s, les photos de Verynext) et ce qui ne l'est pas, avec la raison. Une fusion ordinaire aurait mélangé les deux versions sans conflit visible : l'appli aurait appelé ses routes en anglais (`/warmup`, `/voice`…) pendant que notre moteur garde les siennes, et la démo se serait arrêtée.
- **Repris en plus** : « Dig again ». Un mix revenu sans émergent finit sur « No discoveries yet » et un bouton qui recreuse les mêmes titres ; il complète la limite de 8 s, qui rend ce cas plus probable. Écarté après vérification : sa liste des « playlists pré-analysées » dans la recherche (vraie pour le moteur de son serveur, pas pour celui de la démo : 7 de leurs 910 titres sont dans notre base) et la mise en page de la longue-vue qui lit la largeur de la fenêtre (le rendu serveur du web ne la connaît pas ; la nôtre passe déjà en colonne sur téléphone).
- **Vérifié de bout en bout** (Chrome, 390 px) : un mix sans émergent affiche « No discoveries yet » et « Dig again » ; un appui affiche « Digging… », le moteur répond en 7 s (son journal), et le nouveau mix est gardé : Jowee Omicil, puis Laurent Bardainne et Omer Avital, deux émergents ; la carte de fin redevient « That's your mix ». Typage, lint, 52 tests.

### Les photos des objectifs de Verynext, reprises d'Eugene (9 h 55 – 10 h 04)

- **Demande d'Aurian** : « au niveau d'Eugene, il y avait aussi les photos dans Verynext à implémenter ».
- **Repris de sa branche** : six projets de démo à la place des cinq objectifs (enregistrer un EP, presser des 45 tours, jouer dans quatre clubs, louer un van, tourner un clip, monter une cabine de voix), chacun avec sa photo (six illustrations IA, 480 px, leur provenance dans `assets/verynext/PROVENANCE.md`), ce que l'argent paierait et les deux étapes d'avant. La photo ouvre la carte de l'objectif sur la page de l'artiste, et accompagne l'objectif dans la feuille de soutien ; dessous, « AI illustration ». Repris aussi : la valeur lue par les lecteurs d'écran sur la barre de l'objectif, et une feuille de soutien ouverte sans artiste qui dit « No artist selected. » au lieu de planter (avec les projets, un identifiant inconnu la faisait tomber).
- **Pas repris** : sa réécriture des mots en « demo » partout (« Try a demo pledge » au lieu de « Support Stomy Bugsy », « Pledge 7 € / month in demo », « View demo » dans le lecteur) : l'écran dit déjà que les chiffres sont inventés, et « Support » est le mot du canon. Mais une phrase juste de sa version : Deezer paie double à **1 000 écoutes par 500 personnes** dans le mois ; notre texte oubliait les 1 000, corrigé. Les étapes passées disent « Done » et non plus « Funded by supporters », puisque ce sont maintenant des choses que l'artiste a faites.
- **Vérifié** : les six photos chargées dans les six cartes (Chrome, 390 px), la page d'un artiste et la feuille de soutien regardées à 390 et 1280 px, le `/support` sans artiste ; sur l'iPhone d'Aurian, la page de Stomy Bugsy avec sa photo (capture de l'écran), puis le téléphone remis sur l'accueil ; typage, lint, 52 tests (dont celui d'Eugene sur les profils).

### Le T7 revenu, le moteur relancé ; le mix plus rapide, mesuré ; une attente sans fin corrigée (8 h 47 – 9 h 48)

- **Le moteur** est relancé dès le retour du disque T7, avec la limite de 8 s du mix ; il répond aussi depuis le Wi-Fi (le téléphone), et l'appel de Mo répond.
- **Mesuré** (deux titres frais, dont les 20 artistes proches n'avaient jamais été analysés) : un mix qui attend toutes les analyses, comme avant, a pris **66,9 s** (Kery James, 5 émergents) ; avec la limite de 8 s d'Eugene, **36,8 s** (Jowee Omicil, 5 émergents). C'est indicatif : deux titres différents, puisqu'un même titre ne se mesure pas deux fois à froid. Un mix dont les analyses sont faites revient en 6,8 s. Pendant la démo, le préchauffage (dès qu'un titre est choisi) fait déjà l'essentiel.
- **Un défaut trouvé par la suite complète des tests, et corrigé** : dans le cache des mix, la vérification « un mix sans émergent ne se garde pas » passait avant la remise du résultat ; si elle échouait, ceux qui attendaient ce même calcul attendaient pour toujours (le test du cache restait bloqué 150 s ; la version d'Eugene avait le même défaut). Maintenant le résultat est remis d'abord, puis le moteur décide s'il le garde, avec une vérification qui ne peut pas échouer. L'autre endroit qui remet des résultats partagés (les analyses, `cache.py`) a été relu : il remet toujours.
- **Vérifié** : la suite complète du moteur, 133 tests en 4 s ; le test du cache, bloqué avant la correction, passe après.
- **Sur l'iPhone, Expo Go rouvert par Aurian** : les veines de la bannière « Your mix » sont montées et dessinées (le module GL chargé à la demande, rien d'attrapé par la protection ; capture de l'écran : de fines vagues de lumière sur le violet, Mo immobile devant), et l'onglet Stats est là. Vu aussi sur la capture : au repos, la barre d'onglets d'iOS 26 (Liquid Glass) recouvre la barre « Create my mix », placée à 8 px du bas de l'écran ; elle y était déjà à 7 h 25. C'est la disposition d'Eugene qu'Aurian a voulue : à trancher avec lui.

### Les documents du dépôt remis à jour ; ce que la branche d'Eugene apporte (8 h 14 – 8 h 44)

- **Demandes d'Aurian** : « vérifier que chaque document du GitHub est à jour, et vérifier dans les règles si le GitHub doit être privé » ; puis, sur la branche `desloppify` d'Eugene : garder le nouveau nom de l'onglet, la taille des boutons de la carte au trésor et le fond animé du bloc « Your mix » ; « j'aimais bien les boutons de nav tels quels » ; l'intérieur des settings laisse Aurian dubitatif ; « pour le reste, à toi de voir » ; « il dit qu'il a aussi donné plus de vitesse au mix ».
- **Les règles** : les 9 règles du Discord (collées par Aurian le 28 novembre), la page des ressources d'Unaite et la présentation du 28 novembre ne demandent nulle part un dépôt privé. Elles interdisent de publier le SDK, les kits et le jeu de données de Deezer (règle 4), et tout secret. Vérifié : aucun de ces fichiers dans tout l'historique (254 fichiers commités un jour), aucune des 14 valeurs secrètes connues dans le contenu de tous les commits.
- **Les documents** : 23 documents relus contre le code et les données. Corrigés : le README (l'écran de priorités retiré samedi soir présenté comme actuel, l'appel de Mo « pas encore essayé sur un iPhone », le nom « Deezer Verynext », la pub audio marquée à faire alors qu'Eugene l'a faite) ; `docs/projet.md` (son « aujourd'hui » datait de samedi 15 h 30 : playlist « 3 + 2 », un moteur que l'appli « n'appelle pas encore », la connexion Deezer « pas encore faite », un récap « sans voix » ; le jeu de données est passé de 173 à 888 morceaux) ; `app/README.md` (deux fichiers qui n'existent plus, la connexion Deezer « non construite », les parcours décrits avec Mo au lieu de leur outil) ; `app/web/README.md` (« la démo du pitch ») ; `PRODUCT.md` (la plateforme, la playlist « 3 + 2 ») ; `engine/README.md` et `engine/brancher-l-appli.md` (les poids appris des gestes) ; le canon (`docs/marque.md`). Les documents de préparation et ce registre restent tels quels : ce sont des archives datées.
- **La branche d'Eugene** (2 commits, 88 fichiers, partie de 6 h 25 : sans le travail fait depuis) n'est pas fusionnée telle quelle ; repris à la main : le nom de l'onglet **Stats** et son icône (notre tableau dedans) ; les titres de la carte au trésor sur une étiquette de parchemin qui reste dans la carte ; **les veines de la bannière « Your mix »** (un shader GL : cinq veines aux couleurs des couches, qui s'allument avec le titre qui joue ; le module `expo-gl` manque à l'APK 1.0.1, où la bannière garde son dégradé, et un dessin qui échoue ne peut pas casser l'accueil) ; **la vitesse du mix** (le moteur n'attend les analyses des candidats que 8 s, et ne garde pas un mix revenu sans émergent ; l'appli non plus). Pas repris : la barre de navigation et la barre fixe en haut de l'accueil (Aurian aimait les siennes, et la barre fixe avait été retirée à sa demande) ; le contenu de l'onglet Stats d'Eugene ; **le renommage en anglais de toutes les routes du moteur** (il casserait l'appli, la web app, la page du test et la connexion Deezer du téléphone, sans rien de visible) ; le moteur déployé sur son serveur ; la bouche de Mo pendant l'appel (une réécriture de l'écran d'appel corrigé ce matin) ; les photos de Verynext et le reste du magasin de l'appli. Sa branche ne doit pas être fusionnée telle quelle : elle effacerait le travail du matin.
- **Deux incidents** : le disque T7 débranché a arrêté le moteur (son Python est sur le T7) ; il repart dès que le disque est rebranché. Et j'ai rechargé l'appli de l'iPhone par `DevSettings.reload()` : dans Expo Go, cela recharge le JavaScript sans les modules natifs d'Expo (« Cannot find native module 'ExpoAsset' ») ; il faut fermer et rouvrir Expo Go. Les deux pièges sont consignés dans `app/README.md`.
- **Vérifié** : dans Chrome (390 et 1280 px), la carte avec ses 3 épingles et l'onglet Stats avec notre tableau ; typage, lint, 51 tests de l'appli ; les 17 tests du moteur sur la longue-vue et le mix, dont les 2 nouveaux ; le code iOS et Android se construit.
- **Publié** : la mise à jour du téléphone (groupe `4753e7b9`, après une recherche de secrets qui arrête tout si autre chose que le jeton public apparaît), servie à Android comme à l'iPhone.
- **Pas vérifié** : les veines de la bannière sur l'iPhone (il faut rouvrir Expo Go) ; la vitesse du mix, mesurée (le moteur attend le T7) ; la suite complète du moteur.

### L'appel avec Mo tient dans l'écran du téléphone (7 h 35 – 8 h 14)

- **Demande d'Aurian** : « sur le chat avec Mo, réduis la taille des sous-titres, comme ça tout ne déborde pas ; vérifie sur mon téléphone directement ».
- **Mesuré sur l'iPhone d'Aurian pendant un vrai appel** : le titre « Mo · Keymotion » passait sous la barre d'état (y = 26 ; la barre fait 47 px), les sous-titres de Mo prenaient 5 lignes de 22 px (145 px) et étaient coupés, et les boutons finissaient à 841 px, sur la barre du bas : l'écran demandait 19 px de plus que le téléphone. Une ligne « You: … » en plus les poussait hors de l'écran.
- **Corrigé, sur téléphone seulement** (le navigateur garde sa mise en page, faite pour un ordinateur) : les sous-titres de Mo passent à 17 px et 4 lignes au plus (autant de mots que 5 lignes de 22 px, dans 92 px au lieu de 145), ceux de l'auditeur à une ligne ; la barre d'état et la barre du bas restent libres ; le visage de Mo prend la place qui reste quand les mots et les boutons sont au plus long.
- **Vérifié sur l'iPhone** : titre à 55 px, sous-titres en 4 lignes de 23 px, boutons finis à 802 px (la barre du bas commence à 810), puis une vraie capture de l'écran (le module de capture d'Expo Go, appelé par la connexion de débogage) avec le cas le plus long : rien ne déborde. Dans le navigateur, l'appel n'a pas changé (1280 et 390 px, sans erreur). Typage, lint. Mise à jour publiée (groupe `6bcc04f7`), servie à Android comme à l'iPhone.

### L'accueil du téléphone comptait deux fois la barre d'état (7 h 26 – 7 h 35)

- **Trouvé en relisant mon propre rapport** : j'avais écrit que le nom Keymotion, 47 px trop bas sur l'iPhone, venait d'un défilement resté d'avant un rechargement à chaud. C'était faux : l'appli du téléphone avait été relancée à 7 h 06, après ma modification, et un accueil ouvert à neuf sur l'iPhone avait le même vide.
- **La cause**, lue dans le code de react-native-screens : dans un onglet natif, le premier défilement d'un écran passe de « never » à « automatic » (expo-router active cette option par défaut). iOS place donc déjà la page sous la barre d'état, et l'accueil ajoutait encore la hauteur de cette barre : une bande vide de 47 px en haut. Sur Android, expo-router ne s'occupe que du bas.
- **Corrigé** : sur iPhone, le haut de l'accueil n'ajoute plus la barre d'état ; sur Android, il l'ajoute toujours. Le piège est consigné dans `app/README.md`. Au passage, deux textes décrivaient encore la pioche entière (`app/README.md` et un commentaire de `home-top.web.tsx`) : remis au t d'aujourd'hui.
- **Vérifié sur l'iPhone d'Aurian** : un accueil ouvert à neuf a son nom à 56 px du haut et « Talk to Mo » à 55 (la barre d'état fait 47 px), au lieu de 103. L'écran d'essai est refermé et l'accueil remonté à neuf, sans relancer l'appli, ce qui aurait fait sonner Mo. Typage, lint, 48 tests ; le web n'a pas changé (capture à 390 px). Mise à jour publiée (groupe `b9905db3`), servie à Android comme à l'iPhone.
- **Vérifié en lecture seulement** : le Mix, hors des onglets, garde son réglage (l'ouvrir aurait lancé de la musique sur le téléphone d'Aurian). **Pas vérifié** : Android sur un vrai téléphone (rien n'y change).

### Le t de Keymotion redevient une lettre ; la Spyglass vérifiée sur l'iPhone lui-même (6 h 57 – 7 h 26)

- **Retours d'Aurian** : « en vrai le t d'avant était mieux, plus "pro", remets-le » ; « la Spyglass n'a pas changé, je t'ai laissé juger par toi-même en restant dessus sur le téléphone » ; « la Treasure map, c'était déjà bon ; la connexion Deezer, je la testerai en dernier ».
- **Fait** : le t de Keymotion est de nouveau la lettre de la police, sa barre remplacée par une lame de pioche courbe ; la gemme reste le point du i, sans éclats. En regardant le mot en grand, deux défauts corrigés : un trait d'un pixel sous la barre retirée (la découpe s'arrêtait pile sur le bord de la barre ; mesuré dans le fichier de la police, ce bord est à 397 unités à droite de la tige, et non 403 comme je l'avais noté), et les arêtes de la gemme qui dépassaient de la pierre, grises sur le fond sombre (elles sont maintenant coupées à sa forme). La mise à jour est publiée (groupe `893cb42c`) : Expo la sert à Android comme à l'iPhone.
- **Vérifié sur l'iPhone d'Aurian**, par la connexion de débogage d'Expo : je ne vois pas l'écran, mais l'appli donne la place exacte de chaque texte, bouton et image. Le téléphone fait tourner le code du jour. La Spyglass est une seule colonne à 16 px des bords (titre, texte et boutons sur 358 px de large) ; après une vraie fouille (« Dig from these 10 songs », 29 s), les cinq cartes gemmes aussi (pochettes de 323 px, raisons, Support, cœur) : rien ne sort de l'écran. L'accueil non plus, mais le nom y était 47 px trop bas (l'explication écrite d'abord ici était fausse : voir l'entrée au-dessus). L'iPhone est ensuite revenu sur l'accueil.
- **Vérifié aussi** : le mot dessiné par l'appli, capturé 8 fois plus grand ; l'ouverture et l'accueil dans Chrome à 390, 360 et 1280 px ; le code iOS et Android se construit ; 48 tests, typage, lint.
- **Pas vérifié** : la connexion Deezer sur le téléphone, qu'Aurian testera en dernier.

### Keymotion dessiné, une pioche qui frappe la gemme ; l'accueil sans barre ; la Spyglass réparée sur téléphone (6 h 35 – 6 h 57)

- **Retours d'Aurian** : « transformer le point du i de Keymotion en gemme et le t en pioche » ; « il ne faut pas utiliser le logo » ; « garde exactement la même police en changeant des petits détails » ; « le t doit être une vraie pioche qui tape sur le diamant, oublie le côté lettre » ; « je ne sais pas si avant Keymotion était opaque au point d'être au-dessus de tout » ; « quand j'appuie sur Spyglass c'est toujours fucked up » (capture : les mots écrasés dans une colonne de 110 px qui sort de l'écran).
- **Fait** : le mot Keymotion dessiné dans la police de l'appli (Bricolage Grotesque ExtraBold : les contours des lettres viennent du fichier de la police), le t remplacé par une vraie pioche dont la pointe frappe la gemme posée comme point du i, avec des éclats. Il ouvre l'accueil et l'ouverture ; plus de barre fixe au-dessus de l'accueil, le nom défile avec la page (comme le grand titre d'avant), « Talk to Mo » à côté sur téléphone. Le logo de `docs/logo/` n'est pas utilisé. **La Spyglass sur téléphone** : React Native ne passait pas à la ligne une rangée de blocs qui peuvent rétrécir, il les écrasait ; la même cause touchait les cartes gemmes, les chemins de l'accueil, les deux colonnes de la Treasure map, l'en-tête de la liste du mix et le tableau des réglages. Sur téléphone, ces rangées sont maintenant des colonnes, posées une fois dans `constants/layout.ts`.
- **Vérifié** : la pioche et la gemme en grand puis aux tailles réelles (26 et 46 px) ; l'ouverture et l'accueil dans Chrome à 390 et 1280 px ; le haut de l'accueil du téléphone sur une page d'essai (supprimée ensuite) ; plus d'erreur d'hydratation sur l'accueil web (l'erreur venait d'un cache périmé d'Expo après le retour de `app-tabs.web.tsx`, vidé par un redémarrage avec `--clear`, et d'identifiants SVG) ; le code iOS et Android se construit ; 48 tests, typage, lint.
- **Pas vérifié** : la Spyglass, la Treasure map et les cartes gemmes sur l'iPhone lui-même, après la correction.

### « Save to Deezer » sur le téléphone : la connexion Deezer dans l'appli (6 h 27 – 6 h 35)

- **Retour d'Aurian** : « l'envoi vers Deezer de la playlist n'est pas reporté je crois ».
- **Pourquoi** : sur téléphone, il fallait se connecter à Deezer, et Deezer ne renvoie qu'à l'adresse enregistrée pour notre appli, `http://localhost:3000/callback`, qui n'existe que sur le Mac ; le serveur HTTPS que Maxence a préparé répond 401 et n'est pas à nous. Le bouton était donc caché.
- **Fait** : le téléphone parle au moteur du Mac par le Wi-Fi et montre la vraie page de connexion de Deezer dans l'appli. Quand Deezer renvoie vers `localhost:3000/callback`, l'appli attrape ce retour sans le charger et passe le code au moteur, qui fait l'échange (PKCE) et garde la connexion sous une session que le téléphone envoie ensuite. Deux routes dans le moteur : `GET /compte/connexion-appli` et `POST /compte/rappel-appli`. « Save to Deezer » (en haut du Mix et dans sa liste) et « Connect Deezer » de la Spyglass marchent donc sur téléphone.
- **Vérifié** : 3 tests du moteur sur un vrai serveur local (le départ donne une session et l'adresse de Deezer sans cookie ; le bon code connecte ; un mauvais état est refusé sans appeler Deezer), 131 en tout ; 2 tests de la lecture du retour dans l'appli, 48 en tout ; les routes répondent par le Wi-Fi (`oauth.deezer.com/authorize`, retour `localhost:3000/callback`) ; le code iOS et Android se construit.
- **Pas vérifié** : la connexion jusqu'au bout avec un vrai compte Deezer sur l'iPhone (je ne tape pas de mot de passe). C'est le test d'Aurian : Mix → Save to Deezer → se connecter → la playlist dans Deezer.

### Le téléphone à la main d'Aurian : le bas et la bannière d'Eugene, Mo à habiller, la carte et la longue-vue (5 h 38 – 6 h 25)

- **Retours d'Aurian, l'iPhone en main** : la notification d'appel trop haute ; les boutons du bas d'Eugene étaient mieux ; reprendre sa bannière « Your mix » au premier plan ; réadapter la mascotte à habiller (« la 3D en scrollant sur téléphone pour du streaming, c'est un peu too much ») ; « Talk to Mo » mal placé ; Mo appelle trop vite (« laissez-nous découvrir ») ; Treasure map et Spyglass « non optimisés » (le clavier cache les résultats) ; « 5 tracks, with artists you have not heard yet », ce n'est pas exact ; un appui sur le ventre de Mo ouvre le mix ; la pose choisie n'est pas gardée ; pour les chemins, pas de mascotte mais une belle carte et une belle longue-vue, sur fond blanc.
- **Fait** : sur téléphone, la barre d'onglets et la barre des titres flottante d'Eugene ; l'appel sous la barre d'état ; la bannière « Your mix » d'Eugene en tête, qui dit exactement ce que contient le mix (« Your 2 songs, then 2 artists just starting out. »), avec Mo habillé dans son coin (un appui sur lui ouvre « Dress Mo », sur la bannière le mix) ; « Talk to Mo » dans la barre du titre ; Mo n'appelle plus avant 45 s de visite, ni pendant une écoute, ni après un appel passé par l'auditeur. **La mascotte à habiller d'Eugene**, qui n'avait que des formes provisoires, est dessinée en Mo (Higgsfield, GPT Image 2.6, dessin plat) : 4 poses, 3 pelages (le pelage seul recoloré, pour que les accessoires restent en place), 5 accessoires, leurs points d'accroche calculés pose par pose ; la pose choisie est gardée. Sur téléphone, Mo est ce dessin plat dans l'appli ; la 3D reste pour l'ouverture et l'appel. Les deux chemins montrent une carte au trésor et une longue-vue, sur fond blanc, dans le même dessin. La Treasure map met la recherche en premier, le clavier ne cache plus les résultats et « Dig » reste à portée ; la Spyglass ne propose plus un « Connect Deezer » qui ne faisait rien sur téléphone. La mise à jour est publiée pour l'APK 1.0.1.
- **Vérifié** : dans Chrome à 390 et 360 px (une page d'essai pour la bannière du téléphone, supprimée ensuite) : la bannière, Mo dans la pose choisie, un appui sur son ventre ouvre « Dress Mo » et un appui sur les mots ouvre le mix (écran tactile simulé) ; « Dress Mo » habille et garde la tenue (`{"pose":"sorting","head":"crown"}`) ; la Treasure map à 390 et 1280 px. Le code iOS et Android se construit ; 46 tests, typage, lint ; la mise à jour 1.0.1 est servie à iOS et Android.
- **Pas vérifié** : sur l'iPhone lui-même (la barre d'Eugene, la bannière, l'appel de Mo par la WebView). C'est le test d'Aurian, l'appli ouverte depuis le Mac.

### Le téléphone affiche la web app, et Mo l'appelle pour de vrai (5 h 06 – 5 h 38)

- **Retour d'Aurian** : « pourquoi la version mobile est si différente de la web app ? Ce que je t'ai dit de prendre, c'était le scrolling uniquement ; il n'y a même pas l'agent vocal sur téléphone ».
- **Pourquoi** : Eugene avait fait deux copies de chaque écran, une pour le navigateur et une pour le téléphone. Tout ce qu'on a repris de la web app (l'accueil avec Mo, la carte, les cartes gemmes, les onglets, l'appel de Mo) est allé dans les copies du navigateur, et je vérifiais dans Chrome : le téléphone gardait ses premiers écrans, sans les polices de la marque ni l'ouverture de Mo. L'appel de Mo n'existait que dans le navigateur : la bibliothèque d'ElevenLabs pour téléphone demande du code natif qu'Expo Go ne charge pas, et sans compte Apple Developer, pas d'appli iPhone à nous.
- **Fait** : une seule version de chaque écran, celle de la web app (accueil, recherche, liste du mix, lecteur, onglets, barre des titres choisis, bloc de soutien, mise en page) ; de l'appli d'Eugene, il reste le défilement du Mix. Sur téléphone, les polices de la marque (l'appli attend qu'elles soient chargées) et l'ouverture avec Mo qui mine. **Mo au téléphone** : le même écran d'appel ; sa voix passe par la bibliothèque web d'ElevenLabs, dans une page invisible de l'appli (une WebView, qu'Expo Go sait faire), avec le micro. Pendant l'appel, le son sort du haut-parleur et la musique se coupe. Un nouvel APK, 1.0.1, avec la WebView et le moteur en `http` autorisé : le premier APK ne pouvait sans doute pas joindre le moteur (Android refuse le `http` sans autorisation).
- **Vérifié** : la page de l'appel seule dans Chrome, comme dans la WebView (adresse https, micro joué depuis un fichier) : Mo décroche en 1,2 s, entend « Put Love Me by Lil Wayne on my map », échange le titre avec God's Plan, creuse au « Dig now » ; les appels d'outils et le volume des voix arrivent à l'appli. L'appel du navigateur refait à la voix après le changement : même résultat, jusqu'au mix. Le code iOS et Android se construit (sans l'ancien accueil ni l'ancien appel) ; captures 390, 360 et 1280 px regardées ; 46 tests, typage, lint, expo-doctor 20 sur 20.
- **Pas encore vérifié** : sur un vrai iPhone (le micro et le haut-parleur de la WebView d'iOS). C'est le test d'Aurian, par le QR code affiché sur le Mac.

### L'iPhone sans aucun compte (4 h 33 – 5 h 06)

- **Retour d'Aurian** : « j'arrive pas à me co sur Apple, ça me demande un login ».
- **Le chemin sans compte** : Expo Go ouvre l'appli directement depuis le Mac (`exp://<adresse du Mac sur le Wi-Fi>:8081`), sans login Expo ni compte développeur Apple ; il faut seulement Expo Go (App Store, gratuit) et le même Wi-Fi. Un QR code est affiché sur l'écran du Mac, à viser avec l'appareil photo de l'iPhone.
- **Vérifié** : le Mac sert l'appli sur le Wi-Fi à un iPhone (manifeste anonyme, SDK 58) ; le paquet iOS est déjà préparé (9,3 Mo en 11 s, le téléphone le charge plus vite) ; le moteur répond aussi par le Wi-Fi ; le QR code est lu par Vision, le lecteur d'Apple (le même que l'appareil photo de l'iPhone) : `exp://192.168.16.149:8081`.
- Si c'est l'App Store qui demande l'identifiant Apple (pour installer Expo Go), c'est le compte Apple d'Aurian : personne d'autre ne peut le taper.

### L'APK Android est prêt ; le moteur sort du dossier temporaire (4 h 28 – 4 h 32)

- **L'APK** : le build EAS est fini, [le lien de l'APK](https://expo.dev/artifacts/eas/mog0dqo87fmHLOtDCVWMVRj-4JP07aACwne3qKEkRQU.apk) (à ouvrir sur le téléphone Android). Il suit le canal `preview` comme l'iPhone dans Expo Go.
- **La mise à jour des téléphones** publiée sur `preview` (groupe `e8549a32`) : « Edit songs », « Compare bass » seulement quand la basse compte, et le reste de la nuit. Vérifié : le serveur d'Expo sert cette mise à jour à l'iPhone et à Android. Avant la publication, le paquet exporté a été fouillé pour chaque clé privée qu'on a : il n'y a que `EXPO_PUBLIC_API_TOKEN`, public par construction (Expo l'écrit dans l'appli), qui n'ouvre que le serveur média sur le Wi-Fi ; ni Gradium, ni ElevenLabs, ni Deezer.
- **Le moteur** tournait avec un environnement Python rangé dans un dossier temporaire, que le Mac vide quand il redémarre : la démo serait tombée. Il est maintenant dans `engine/.venv`, là où le README le met (ignoré par Git ; déplacé, pas copié, car le disque n'a plus que 4,8 Go de libre). Vérifié après le redémarrage : les 10 modules, les 128 tests, `/compte`, `/mo/appel`, `/recherche`, et une vraie analyse (Weekend in Texas : modèles chargés en 1,8 s, analyse en 5,1 s, 129,9 BPM).
- **À savoir pour la démo** : ce Python vient de l'Anaconda du disque T7 (`/Users/aurian/T7Anaconda`) : le T7 doit être branché pour lancer le moteur.

### « Save to Deezer » revient dans le Mix (4 h 18 – 4 h 28)

- **Retour d'Aurian** : « tu as aussi enlevé la connexion rapide à Deezer pour transmettre le mix actuel à Deezer ».
- **Ce qui s'était passé** : le bouton existait toujours, mais dans la liste du mix ; depuis que « Dig », « Your mix » et « Create my mix » ouvrent le Mix d'Eugene (3 h 08), on n'y passait plus.
- **Fait** : en haut du Mix, à côté de « Edit songs », la pastille **Save to Deezer**. Sans connexion, le geste ouvre la connexion Deezer (« Connecting… »), puis écrit la playlist (« Saving… ») ; ensuite elle dit **Open in Deezer**. Le Mix et la liste partagent le même enregistrement (`useSaveToDeezer`), et la playlist porte le nom des artistes du mix, chacun une fois (avant, deux titres de Drake donnaient « Drake, Drake »). Sur un téléphone de 360 px, « Edit songs » devient « Edit » pour que les trois boutons ne se touchent pas.
- **Vérifié dans Chrome**, à 390 px, 360 px et 1280 × 800 : le geste ouvre la vraie page de connexion de Deezer ; si on la ferme, la pastille redevient « Save to Deezer » ; une fois le mix enregistré, le Mix et la liste disent « Open in Deezer ». La largeur de la pastille ne bouge pas d'un état à l'autre (148 px). 46 tests, typage, lint.
- **Sur les téléphones**, la pastille n'apparaît pas encore : la connexion Deezer y passe par l'adresse HTTPS que Maxence prépare (`EXPO_PUBLIC_DEEZER_URL`).

### Mo enlève et échange un titre ; « Edit songs » dans le mix (4 h 07 – 4 h 18)

- **Retours d'Aurian** : « la voix ne comprend pas quand je lui dis d'enlever un morceau de la carte pour en mettre un autre, pourtant c'est elle qui propose » ; « le mix n'a pas d'endroit pour modifier ses sons facilement ».
- **Ce que disait son appel de 4 h 09** : la carte était pleine ; Mo demandait lequel enlever, Aurian disait « God's Plan », Mo répondait « je le jette ! » sans rien faire (il n'avait aucun outil pour enlever), puis butait encore sur la carte pleine.
- **Fait** : `add_song` prend `replace` (le titre à enlever, en une seule action quand la carte est pleine) et un outil `remove_song` enlève un titre par son nom, son artiste ou sa place (« le troisième », « le dernier ») ; la règle `matchPick` est testée (`lib/mo-talk.ts`) ; la consigne de Mo lui interdit d'annoncer une action avant que l'outil ait répondu « Done ». Dans le Mix, « Edit songs » (en haut à droite) et, dans la liste du mix, un lien « Edit songs » ouvrent la carte au trésor avec ses titres : × pour en enlever, la recherche pour en ajouter, « Dig » refait le mix.
- **Vérifié** : un appel parlé avec la carte pleine (« Put Love Me by Lil Wayne on my map », « Take off God's Plan », « Dig now ») : Mo échange les deux titres en une action et ouvre le mix fait de Phone Keys Wallet, Weekend in Texas et Love Me ; dans Chrome, Edit songs → la carte → × → Dig → le mix refait sans le titre enlevé. 46 tests, typage, lint.

### L'appli sur les téléphones : APK Android, iPhone par Expo Go (3 h 50 – 4 h 07)

- **Demande d'Aurian** : rendre l'appli disponible sur iOS et Android ; pas de compte Apple Developer ; « fais-le toi-même, je suis fatigué ».
- **Connexion au compte Expo** (`aurianebgy`) : `eas login` ne marche pas sans terminal ; par code d'appareil (`--device --non-interactive`), approuvé par Aurian dans son navigateur (son Chrome n'était pas connecté à Expo : seul lui pouvait se connecter).
- **Fait** : projet `@aurianebgy/keymotion` créé et lié ; `expo-updates` installé et `eas update:configure` (adresse des mises à jour, version d'exécution `appVersion`, canaux `preview` et `production`) ; un APK Android lancé dans le nuage d'Expo (clé de signature créée par EAS) ; une mise à jour publiée sur le canal `preview` pour iOS et Android, que l'iPhone ouvre dans Expo Go (QR code sur le Bureau d'Aurian : `keymotion-expo-go.png`).
- **Vérifié** : les deux manifestes de la mise à jour sont servis (200, SDK 58, « Keymotion »). **Pas vérifié** : l'ouverture sur un vrai iPhone et l'installation de l'APK (pas d'appareil ici).

### « Compare bass » seulement quand la basse est une raison (3 h 33 – 3 h 42)

- **Question d'Aurian** : « pourquoi ça me demande de comparer la basse à chaque fois dans le scroll ? » Parce que le Mix montrait le bouton sur chaque artiste émergent, même choisi pour son tempo ou sa couleur (et les deux lecteurs aussi).
- **Fait** : une seule règle, `bassIsAReason` (`lib/emerging.ts`, testée) : le bouton n'apparaît que si une des raisons du titre parle de la basse (« A bass line that moves like yours »), dans le Mix et les deux lecteurs.
- **Vérifié** : dans le Mix, Larry Fleet (« A bass line that moves like yours, 96 % ») a le bouton, Lauren Alaina (couleur, tempo, accords) non ; 45 tests, typage, lint.

### L'appli prête pour iOS et Android (3 h 24 – 3 h 28)

- **Demande d'Aurian** : « rendre l'appli mobile disponible sur iOS et Android ».
- **Constaté** : ce Mac ne peut rien compiler en natif (Java 1.8, pas de SDK Android, pas de Xcode) ; aucun compte Expo n'est connecté ; les icônes étaient celles d'Expo (le « A » bleu) ; `expo-doctor` signalait `expo-asset` manquant (« l'appli peut planter hors d'Expo Go »).
- **Fait** : icônes, icône adaptative Android et écran de lancement tirés de Mo (son image d'appel) ; `expo-asset` installé (20 vérifications sur 20) ; `eas.json` (un APK Android à installer depuis un lien, une version iOS interne, la production) avec l'adresse du moteur, que `.env.local` n'emporte pas ; les paquets iOS et Android se construisent, sans le SDK d'ElevenLabs dedans.
- **Bloqué** : la compilation dans le nuage d'Expo demande la connexion au compte Expo de l'équipe (`npx eas-cli login`), et l'installation sur iPhone un compte Apple Developer. En attendant : Expo Go sur le même Wi-Fi.

### Mo agit au lieu de parler, et ne se coupe plus (3 h 08 – 3 h 24)

- **Retours d'Aurian** : « l'agent bugge, se coupe, et ne met pas en place des actions en autonomie, par exemple ajouter un son que l'user lui dit : il parle seulement » ; « il faut que l'agent fasse réellement l'action : l'user ne doit pas avoir à écrire encore alors qu'il l'a déjà donné ».
- **Ce que disaient les vraies conversations** (journaux d'ElevenLabs, ses quatre appels de 2 h 38 à 3 h 07) : des voix autour de lui (en français) coupaient Mo au milieu d'un mot et étaient prises pour ses réponses (son bonjour coupé 3 fois sur 4) ; Aurian demandait « Love Me de Lil Wayne », puis « do it », et Mo répondait sans rien faire : il n'avait aucun outil pour agir ; « une carte à partir de Midnight Rendezvous » ouvrait une carte vide, où il aurait fallu rechercher le titre. Les fins étaient normales (« Client disconnected: 1000 »).
- **Fait** : Mo a de vrais outils, `add_song` (le titre dit est cherché sur Deezer et posé sur la carte au trésor ; Mo reçoit le titre trouvé ou la raison), `start_mix` (il creuse et ouvre le mix), `play_song` (il le joue) et `open_path` ; sa consigne : agir tout de suite, ne jamais faire retaper, « do it / go / okay » valent un oui, ignorer les paroles qui ne lui sont pas adressées. Les interruptions sont coupées et son bonjour protégé ; ce qu'on dit pendant qu'il parle est entendu après sa phrase ; l'appli attend son au revoir avant d'ouvrir le mix ou le titre ; une bande « On your map » montre ce qu'il ajoute.
- **Trouvé en vérifiant** : le premier « Love Me de Lil Wayne » trouvé était une version karaoké : la recherche demande maintenant le titre et l'artiste séparément et écarte karaoké, versions d'accompagnement et hommages (2 tests). La détection de pièce bruyante n'est pas dans notre offre ElevenLabs (refusée, 403). L'installateur retrouve les outils par leur nom : relancé, il ne crée plus de doublons.
- **Vérifié** : trois appels parlés (fichiers joués comme micro) : avec des paroles en français pendant le bonjour, Mo finit sa phrase, demande « Were you talking to me? », pose « Love Me » de Lil Wayne sur la carte, entend « Dig now » et ouvre le mix ; « Play Phone, Keys, Wallet » : il dit au revoir et le lecteur joue le titre. 44 tests de l'appli, typage, lint.

### Le mix, c'est le défilement d'Eugene, partout (2 h 35 – 3 h 08)

- **Décision d'Aurian** : « quand on clique sur le mix, on part sur l'interface d'Eugene avec le scrolling : un testeur l'a beaucoup apprécié ». Sur le web, seul Play y menait.
- **Fait** : « Dig » sur la carte au trésor, la carte « Your mix » de l'accueil et « Create my mix » ouvrent le Mix d'Eugene (une chanson par écran) ; la pilule « Your mix » du Mix garde la liste. Pendant la fouille, Mo (le nôtre, en 3D) trie ses gemmes, la scène du canon pour la carte ; sur la carte des découvertes, il parle pendant sa phrase (la règle d'Eugene). La mascotte à habiller d'Eugene garde son écran et sa tuile sur le téléphone.
- **Vérifié** : la carte → « Dig » → la fouille avec Mo → le Mix qui joue « 1 / 3 », à 1280 et 390 px ; typage, lint.

### Le défilement d'Eugene sur ordinateur, et sa voix Gradium rallumée (2 h 22 – 2 h 30)

- **Demande d'Aurian** : « il y a un truc de scroll sur l'appli d'Eugene, et il avait implémenté du Gradium, il y a vraiment de bonnes idées : essaie de voir, au niveau du scroll. » Le défilement, c'est son **Mix** : une chanson par écran, qui se lance quand elle arrive, une carte entre les noms connus et les découvertes, Mo qui dit sa phrase. Sur iPhone s'y ajoutent le grand titre qui se replie et la barre d'onglets qui se réduit au défilement (déjà là).
- **Fait** : sur le web, **Play** du mix ouvre le Mix ; la page tient dans une colonne de 640 px sur ordinateur (la pochette et ses mots ensemble, au lieu d'un titre au bord gauche et d'un cœur au bord droit) ; les indications disent « scroll » au lieu de « swipe » ; l'en-tête « mix » en double est retiré. Vérifié à la molette : un cran, la carte des découvertes ; un autre, « Working Man » de Larry Fleet, qui joue, avec ses raisons et « Compare bass ».
- **Sa voix Gradium était muette en local** : elle vient de son serveur média (`app/server`), attendu sur le port 8080, qui ne tournait pas. Lancé sur cet ordinateur : la voix rend un WAV en 1,2 s, « Compare bass » un MP3 en 0,55 s, la phrase de Mo du Mix se joue. **Trouvé** : sans jeton dans `.env.local`, ce serveur accepte tout le monde et écoutait sur tout le réseau (le Wi-Fi du lieu aurait pu dépenser le crédit Gradium) : il prend maintenant `HOST=127.0.0.1` (vérifié : refusé depuis l'adresse réseau).
- **Vérifié** : typage, lint ; captures à 1280 px et 390 px, le Mix à la molette.

### Le Mix d'Eugene fusionné avec Mo au téléphone (2 h 17 – 2 h 22)

- **Constaté** : Eugene a poussé sur `main` pendant que Mo se faisait (01 h 29 – 02 h 07, 74 fichiers) : son « Mix » défilant sur téléphone (`mix.tsx`), une mascotte personnalisable (`mascot.tsx`), le récap calé sur la voix, et des copies web des écrans (`*.web.tsx`) qui gardent l'interface de `main` dans le navigateur. Son principe : « l'appli garde son Mix ; le web et le moteur suivent `main` ».
- **Fusionné** : deux conflits seulement (`_layout.tsx`, l'accueil du téléphone), résolus avec sa version ; l'appel de Mo est branché là où il marche en direct, le web : la route `call` dans `_layout.web.tsx`, la notification et « Talk to Mo » dans l'accueil web. Le repli du téléphone suit sa nouvelle API de voix (`say()` rend `{ finished, stop }`).
- **Vérifié** : typage, lint de tout `src`, 42 tests de l'appli, 3 du serveur, la suite du moteur ; un appel parlé complet sur la version fusionnée (notification, bonjour, humeur, recommandation, « Yes, let's go », `/map`).

### Mo au téléphone : l'agent vocal qui t'appelle et t'envoie sur un des deux chemins (1 h 47 – 2 h 17)

- **Demande d'Aurian** : « un agent vocal taupe qui arrive par notification, avec qui une conversation se déclenche comme dans BeeDone, en temps réel, avec ElevenLabs ; le but : orienter vers un des deux chemins ; un dialogue orienté presque type RAG ; il doit être animé, avoir une voix qui change en fonction des émotions ; tout doit bien s'emboîter ». (BeeDone : son coach, Dopa, change de personnalité selon l'humeur.) J'ai compris « l'artiste » comme l'auditeur : les deux chemins sont les siens.
- **Vérifié avant de coder**, dans la documentation d'ElevenLabs : le mode expressif des agents (modèle `eleven_v3_conversational`, balises [excited], [whispers]…), les outils côté appli, le savoir avec RAG, les variables dynamiques, l'adresse signée pour un agent privé, le SDK `@elevenlabs/react`.
- **Côté ElevenLabs** (`engine/keymotion/mo.py`, installé par `python -m keymotion.mo --installer`) : une voix dessinée pour Mo (Voice Design v3 ; les trois essais sont dans `engine/cache/mo-voix/`, le premier est retenu) ; son savoir, le canon de Keymotion en anglais, cherché par RAG ; deux outils côté appli, `set_mood` (sa mine) et `open_path` (le chemin) ; l'agent privé (gemini-2.5-flash, appels de 4 min au plus), sa consigne tirée du canon : une question, au plus une relance, une recommandation avec sa raison, et le chemin ouvert seulement quand l'auditeur l'a dit ou accepté. La clé reste dans le moteur : `GET /mo/appel` donne une adresse signée pour une seule conversation. Les identifiants vont dans `prive/ia.env`.
- **Côté appli** : la notification « Mo is calling » (une fois par visite, quelques secondes après l'ouverture ; manquée après 25 s), « Talk to Mo » sur l'accueil, et l'appel (`mo-call.web.tsx`) : le visage de Mo passe en fondu de « il parle » à « il écoute » (deux boucles nouvelles, même cadrage, Higgsfield : une image 1,25 crédit, deux boucles Seedance 2.5 de 80 crédits ; l'écoute recoupée aux points mesurés pour ne pas sauter), un anneau qui respire avec la voix qui parle, une lumière à la couleur de son humeur, les sous-titres, le micro coupable et un champ pour lui écrire. Il connaît ce que l'appli a vu de toi (titres choisis, likes, ce qu'il a appris de ton oreille, Deezer). Sur un téléphone (Expo Go, sans le SDK natif d'ElevenLabs), il dit sa phrase avec la voix Gradium d'Eugene et les deux chemins sont des boutons.
- **Trouvé en vérifiant** : au premier essai, Mo ouvrait la carte tout seul, 7 s après son bonjour (le faux micro de Chrome bipait) : consigne durcie (pas de chemin sans un oui en mots). Un second anneau restait affiché après la sonnerie ; l'appel dépassait 800 px de haut ; les sous-titres étaient coupés sur téléphone : corrigés en regardant.
- **Vérifié** : dans Chrome, avec une vraie voix jouée comme micro (un fichier : « I have one song in mind… », puis « Yes, let's go! ») : notification, réponse, connexion en 1,2 s, Mo entend, change d'humeur (sa voix et sa lumière), recommande la carte avec sa raison, attend le oui, ouvre `/map` ; quatre appels complets, à 1280 et 390 px, captures et vidéo regardées. 126 tests du moteur, 32 de l'appli, typage, lint.
- **Pas vérifié** : l'écoute de sa voix par une oreille humaine (je ne peux pas écouter : les trois essais sont à écouter, la voix se change en une commande) ; l'appel sur un vrai téléphone.

### Les derniers commits de Maxence fusionnés : au plus un titre déjà aimé (1 h 40 – 1 h 50)

- **Repris** : la Spyglass ne repasse plus tes favoris (le moteur lit tous tes likes Deezer et garde **au plus un titre déjà aimé** parmi les candidats ; l'appli le revérifie avec `atMostOneKnown`, testé), aussi pour la fouille dans l'appli.
- **Écarté** : sa fonction `writePlaylist`, doublon de `savePlaylist` (écrites en parallèle) ; aucun écran ne l'appelait, « Save to Deezer » garde la sienne.
- **Vérifié** : 120 tests du moteur, 28 de l'appli, typage.

### L'appli garde son Mix ; le web et le moteur suivent `main`

- Sur téléphone : défilement, récap synchronisé, objectif de l'artiste après un like, et au plus une phrase après la fin d'une découverte likée. L'onglet Settings reprend les statistiques d'écoute qui guident le prochain mix.
- Le moteur conserve le préchauffage, les budgets de temps et les veines de la Spyglass. L'export mobile utilise une URL de connexion HTTPS quand elle est configurée.

### Le récap suit la voix, le soutien laisse la musique jouer

- La carte lue avance à la fin du clip Gradium, avec une barre calée sur l'audio. Les cartes silencieuses gardent leur temps de lecture.
- Un like sur un titre émergent découvre un lien vers l'objectif de l'artiste : ni coupure parlée, ni carte de soutien intercalée, ni don implicite.
- La veine mesurée s'affiche dans l'interlude et à l'ouverture du récap si deux titres distincts partagent un trait.

### Un seul chapitre pour passer des titres familiers aux découvertes

- **Demande d'Eugene** : ne plus montrer Mo avant chaque titre ni sans voix, et retirer le flou plein écran.
- **Fait** : une carte sépare les titres familiers des artistes émergents dans le défilement. Mo ne s'affiche que pendant sa phrase ; une voix indisponible ne bloque pas l'écoute. Les morceaux et les portraits restent nets sur des fonds unis ou en dégradé.

### Mo laisse place à la musique ; un seul temps fort est lu dans le récap

- **Demande d'Eugene** : empêcher les voix de se chevaucher, raccourcir l'intro avant le titre en montrant Mo, et ne lire qu'environ un quart des diapos du récap.
- **Fait** : l'ancien clip est mis en pause avant de céder la place au suivant. On retire le synthé de secours du téléphone : Android pouvait garder une phrase en attente même après l'arrêt. Mo n'a qu'une phrase et ne retarde pas le titre de plus de quatre secondes. Dans le récap, seule la première découverte peut être lue, pas l'ouverture ni l'appel au soutien.
- **Vérifié** : typage, lint et 26 tests de l'appli, dont l'arrêt suivi d'un nouveau clip et les limites de durée de l'intro.

### Le récap donne un fait par artiste et se lit à voix haute en entier (23 h 31 – 23 h 55)

- **Demande d'Eugene** : se servir des jobs k3s pour un récap « agentique » avec la voix Gradium, et des faits sur les artistes.
- **Fait** :
  - le serveur lit sur Deezer ce qu'il sait de chaque artiste (année de la première sortie, nombre de sorties par type, dernière sortie, titre en tête) et le donne à l'agent, qui en glisse un par diapo. Deezer n'a pas de biographie : ce ne sont que des faits de catalogue, et l'agent n'a toujours pas le droit d'en ajouter (`app/server/recap-facts.mjs`) ;
  - une diapo reformulée qui contient un nombre absent de la diapo et de ses faits est refusée : la phrase de l'appli reste ;
  - dans l'appli, chaque diapo du récap est lue par la voix Gradium et dure le temps de sa voix ; la voix de la diapo suivante se prépare pendant la diapo en cours (deux voix à la fois au plus, la limite de Gradium).
- **Pas fait** : une vraie vidéo (mp4) fabriquée dans le job : trop lente et trop risquée avant dimanche 10 h, pour le même résultat à l'écran.
- **Vérifié** : 3 tests du serveur (`node --test app/server/*.test.mjs`), les 19 tests de l'appli, le typage et le lint.
- **Pas vérifié** : rien n'est déployé ; le job avec ses faits et la voix sur chaque diapo n'ont pas encore tourné pour de vrai, ni sur le VPS ni sur un téléphone.

### La Spyglass part de Deezer, « Save to Deezer », l'ouverture une seule fois (1 h 10 – 1 h 25)

- **Retours d'Aurian** : « il faut connecter à Deezer, parce que là je ne sais d'où les likes sortent : j'ai rien liké et pourtant la longue-vue me donne un résultat » ; « on veut aussi créer des playlists directement dans Deezer (il a possiblement déjà fait ce taf) » ; « le chargement initial revient beaucoup dans l'appli alors que c'est pas censé revenir (c'est peut-être aussi comme tu codes en même temps) ».
- **D'où venaient les résultats** : sans connexion, la Spyglass creusait dans ce qui avait été fait dans l'appli (titres choisis sur la carte, likés, ajoutés, écoutés jusqu'au bout), sans le dire. **Maintenant** (le canon le disait déjà : la Spyglass part de tes favoris Deezer) : l'écran s'ouvre sur Mo à la longue-vue et **Connect Deezer** ; la fouille dans l'appli n'a lieu que si l'auditeur la demande, et l'écran nomme ses titres (« 1 picked on the map, 1 liked ») ; les résultats disent d'où ils viennent.
- **Les playlists dans Deezer** : Maxence avait fait le moteur (`POST /compte/playlist`), rien ne l'appelait dans l'appli. **Save to Deezer** est à côté de Play sur le mix et sur la Spyglass ; sans connexion, le geste ouvre d'abord la connexion. Chaque appel crée une nouvelle playlist chez Deezer : l'appli retient ce qu'elle a écrit (`exported`, dans le store) et le bouton devient **Open in Deezer**.
- **L'ouverture qui revenait** : deux causes. La mienne : Expo lancé avec `CI=1` ne surveille pas les fichiers, donc chaque modification demandait un redémarrage, qui rechargeait l'appli sur ton téléphone et rejouait l'ouverture ; Expo tourne maintenant en surveillance (la modification arrive sur le téléphone sans recharger l'appli ; vérifié : Metro ne recompile que le fichier touché). Celle de l'appli : sur le web, chaque rechargement de la page rejouait l'ouverture ; elle est maintenant retenue pour la session de l'onglet.
- **Trouvé en vérifiant** : quand une boucle de Mo quitte l'écran avant d'avoir démarré, le lecteur vidéo d'Expo sur le web laisse une erreur sans gestionnaire (`play()` interrompu) ; traitée à la source, pour cette seule erreur.
- **Vérifié** : typage, lint, 26 tests ; dans Chrome, l'ouverture montrée au premier chargement et absente après un rechargement (1280 et 390 px) ; la porte de la Spyglass, la fouille demandée puis ses résultats, et Save to Deezer sur le mix, captures regardées à 1280 px et 390 px ; plus aucune erreur `play()` dans le journal de Metro.
- **Pas vérifié** : l'écriture d'une vraie playlist et la fouille dans de vrais likes, faute de compte Deezer connecté ici (identifiant et mot de passe : à faire par l'équipe) ; la connexion marche dans le navigateur et le simulateur iOS de cet ordinateur, pas sur un téléphone.

### La connexion Deezer de Maxence dans l'appli, fusionnée (1 h 03 – 1 h 08)

- **Constaté** : Maxence a poussé deux commits sur sa branche après la fusion de 0 h 25 (`b8f35ef`, `e9f9684`) : la Spyglass de l'appli peut creuser dans les titres likés sur Deezer. Même règle que pour sa première fusion : garder ce qui est positif sans changer ce qu'on construit.
- **Repris tel quel** : `lib/account.ts` (connexion dans une fenêtre, par le serveur de la web app, puisque Deezer n'accepte que `http://localhost:3000/callback` ; session gardée sur l'appareil et envoyée dans l'en-tête `X-Keymotion-Session` ; la fouille suivie étape par étape) ; côté moteur, l'adresse de retour après la connexion, **limitée à l'appli elle-même (`keymotion://`, `exp://`) ou à cet ordinateur** (pas de redirection ouverte vers un autre site), et ses 4 tests.
- **Fusionné à la main** : `explore.tsx`, que j'avais refait pour les cartes gemmes ; sa logique entre dans la nouvelle mise en page. L'invitation à se connecter devient une carte (« Dig from your Deezer likes »), son bouton en secondaire pour laisser Play en premier ; un moteur lancé sans clé Deezer ne montre plus de message de développeur à l'auditeur ; le texte des étapes passe au violet lisible `#C995FF` (`#A238FF` sur ce fond ne tient que 4,2:1). Sa classe de tests remise au-dessus du `if __name__ == "__main__"`.
- **Vérifié** : 118 tests du moteur, typage de l'appli ; la connexion jusqu'à la porte de Deezer, sans identifiants : retour vers l'appli → `oauth.deezer.com/authorize` avec PKCE et le retour `localhost:3000/callback` ; retour vers un autre site → refusé (« adresse de retour refusée ») ; captures regardées à 1280 px et 390 px, invitation et gemmes.
- **Pas vérifié** : la connexion avec un vrai compte Deezer (il faut un identifiant et un mot de passe : à faire par l'équipe) ; marche dans le navigateur et le simulateur iOS de cet ordinateur, pas sur un téléphone.

### Les gemmes de la web app dans l'appli, centrées sur ordinateur (0 h 35 – 1 h 03)

- **Demande d'Aurian** (suite de la fusion) : « on prend aussi les bons points qu'on avait dans notre interface » ; « sur ordi c'est plat ».
- **Livré** : la carte gemme de la web app dans l'appli (`components/gem-card.tsx`) : l'arête de cristal (réservée aux émergents), l'étiquette « Emerging artist » sur la pochette, la lecture sur la pochette avec sa progression, les fans, les raisons de Mo à puces de gemme, **Support** au pied de la carte (vers la page Verynext de l'artiste) et le cœur à côté, puisque le like apprend à Mo. Dans le mix (« Artists you should », deux par rangée sur ordinateur) et dans la Spyglass (la plus proche en tête, seule sur sa rangée, les quatre autres deux par deux). Les deux écrans centrés à 1180 px comme la web app, leur titre en grand ; « Your mix » n'est plus répété dans la barre du haut.
- **Aussi** : une mosaïque de pochettes commune (`components/cover-mosaic.tsx` : quatre pochettes, ou la première seule, jamais une case vide ; accueil et mix) ; la barre d'onglets du web avec les icônes du natif et l'onglet courant allumé en violet.
- **Bug trouvé en regardant** : les cartes passaient sous le champ Remix et « Watch the recap ». Mesuré dans Chrome : chaque carte restait en `position: absolute`, top, left, largeur et hauteur fixées. Cause lue dans Reanimated (web) : pour une animation d'entrée avec des valeurs de départ (`withInitialValues`), sa routine de fin appelle `setElementPosition`, écrite pour les copies des éléments qui sortent. Corrigé : la montée des cartes (opacité 0,45 → 1, 18 px, courbe de la web app, décalées) est menée à la main. Les deux autres animations d'entrée de l'appli (épingles de la carte, gemmes du tableau) sont des préréglages : vérifié dans le code, elles ne passent pas par ce chemin. Le piège est consigné dans `app/README.md`.
- **Corrigé aussi en regardant** : « Support Lauren Ala… » tronqué (le nom quitte le bouton quand il ne tient pas : largeur estimée contre la place mesurée) ; Support pas au pied de la carte la moins haute (`alignContent` de React Native) ; la case vide de la mosaïque, sur le mix puis sur l'accueil.
- **Vérifié** : typage, lint, 26 tests ; captures regardées à 1280 px (mix, Spyglass, accueil, Settings), 390 px et 360 px (mix, Spyglass) ; la montée filmée sur le vrai chemin (accueil, puis la carte « Your mix ») et regardée à 10 images par seconde.
- **Pas repris, décidé** : l'intro vocale de Mo de la web app (l'appli a déjà la promo parlée d'Eugene entre deux titres) ; l'oculaire de la Spyglass (le tunnel est l'animation du canon pour ce parcours) ; « Save to Deezer » : le moteur a `POST /compte/playlist`, mais l'appli n'a pas encore de connexion au compte Deezer.
- **Pas vérifié** : sur un vrai téléphone.

### L'accélération de Maxence fusionnée (0 h 13 – 0 h 25)

- **Demande d'Aurian** : « mon camarade veut merge, il a diminué le temps d'attente ; ne change pas ce qu'on est en train de faire mais vois ce qui est positif à mettre ».
- **Repris** : `POST /prechauffer`, le moteur commence l'analyse dès le premier titre choisi, aimé ou ajouté ; un budget de temps (`budget_s`, de 1 à 60 s) pour l'exploration, 8 s dans l'appli ; la Spyglass plus rapide (favoris lus en parallèle, analyses lancées d'un coup, budget de 10 s, préchauffage dès la connexion).
- **Mesuré** : moteur chaud, un mix en 30,8 s sans départ anticipé, 20,7 s avec `/prechauffer` et 20 s de choix. Le premier mix après un redémarrage du moteur prend 82 s (les modèles se chargent) : **lancer un mix de chauffe avant le pitch**.
- **Vérifié** : 114 tests du moteur, 26 de l'appli ; poussé (`6d25af0`).

### La fusion des deux interfaces : la carte au trésor revient, Keymotion en avant, le tableau du squelette (0 h – 0 h 30)

- **Demandes d'Aurian** : c'est une fusion, nos interfaces étaient belles aussi ; garder la carte et la longue-vue comme avant (j'avais pris « cohérence » et « exploration », écrits sur son tableau, pour des noms : erreur corrigée) ; mettre Keymotion en valeur, l'ordinateur faisait plat ; choisir ses titres était moins clair chez Eugene (« y'a plus de carte ») ; un onglet de réglages avec un tableau immersif et animé de la pondération, fait avec un skill de visualisation, sans effet « généré par IA ».
- **Fait** : la carte au trésor de la web app portée dans l'appli (`react-native-svg`, mêmes tracés ; recherche d'un côté, parchemin de l'autre, la carte d'abord sur téléphone) ; les parcours reprennent leurs noms et les poses de Mo (carte, longue-vue), les animations du tableau devenant ce que Mo fait pendant chaque parcours ; les polices de la marque (Bricolage Grotesque, Onest) ; un accueil Keymotion (Mo qui mine, la phrase de la web app, les parcours côte à côte, le mix montré par ses pochettes) centré sur grand écran ; l'onglet **Settings**.
- **Le tableau** (skill `ui-ux-pro-max`, domaine des graphiques) : pour cinq parts d'un tout, un waffle plutôt qu'un camembert (sous 5 %, les parts se confondent) : l'attention de Mo en 100 gemmes, une couleur par couche, avec chaque part et son écart au départ ; ce que pèse chaque geste en barres de part et d'autre d'un axe, valeur signée et flèche, jamais la couleur seule ; les titres qui ont le plus appris ; « Start over ». Animations Reanimated, une seule fois, transformations seulement.
- **Bug trouvé par un test** : la note d'un titre était plafonnée à 3 alors qu'elle peut atteindre 3,5 ; le tableau aurait affiché d'autres totaux que ce que Mo apprend. Plafond mis au maximum atteignable ; 26 tests de l'appli.
- **Corrigé en regardant** : sur téléphone, la carte débordait (en React Native un bloc ne rétrécit pas sous sa base sans `flexShrink`) ; le cadre bleu du navigateur autour du champ de recherche remplacé par la bordure violette.
- **Vérifié** : typage, lint, 26 tests ; captures dans Chrome à 1280 px et 390 px de l'accueil, de la carte au trésor et du tableau.

## 28 novembre 2026

### L'appli d'Eugene devient la base : Mo dedans, deux parcours animés, l'apprentissage invisible (23 h 15 – 23 h 55)

- **Demandes d'Aurian** : partir de l'appli d'Eugene (son interface, le défilement), garder Mo comme mascotte, au lancement et aux moments où il a du sens ; reprendre les animations des deux parcours de son tableau (cohérence : Mo trie des gemmes ; exploration : Mo creuse un tunnel, un sac de gemmes sur le dos) ; enlever l'écran des préférences, et apprendre des gestes de l'auditeur (réécoutes, durée d'écoute, likes, ajouts à une playlist ; quitter avant 10 s fait l'effet inverse).
- **Branches** : celle d'Eugene, corrigée d'après le PDF (les 4 points vérifiés un à un), et les veines de Maxence (`POST /grappes`) sont dans `main` ; 101 tests du moteur ; un mix d'un titre analysé passe de 10 s à 6,4 s quand la mémoire Deezer est vide.
- **Mo** : deux images (GPT Image 2.6) et deux boucles de 5 s (Seedance 2.5), faites à partir de son rendu de référence ; la boucle d'exploration a été refaite une fois (ses gemmes étaient éteintes au début, raccord 0,888 → 0,937 ; cohérence 0,956). 168 crédits Higgsfield ; il en reste 344.
- **Dans l'appli** : Mo mine à l'ouverture ; l'accueil propose Coherence et Exploration, chacun avec sa scène ; Mo trie les gemmes pendant que le mix se construit, creuse son tunnel pendant l'exploration, tient sa carte quand la recherche est vide ; 1 à 3 titres ; un bouton « ajouter à ta playlist » dans le lecteur ; un nouvel écran Exploration (5 émergents tirés parmi les 10 plus proches d'une veine, aucun titre connu).
- **L'apprentissage** (`app/mobile/src/lib/learning.ts`, 7 tests) : chaque geste donne une note au titre (like +1, ajout +1, réécoute +0,5, écoute au-delà de 10 s jusqu'à +0,5, départ avant 10 s −1) ; elle renforce les couches où ce titre ressemblait le plus aux choix. Un titre aimé fait passer sa couche forte de 0,20 à 0,32, trois titres à 0,60 ; un quart du poids reste toujours réparti. Les poids ne servent qu'au mix suivant : celui à l'écran ne change jamais sous les doigts.
- **Bugs trouvés en route** : les états vides de la recherche et du mix ne s'affichaient jamais (le composant `Status` n'affiche que le chargement et les erreurs) ; la vidéo de Mo débordait de sa case sur le web (une vidéo ne s'étire pas entre des positions : il faut lui donner sa taille) ; une taille lue sur la fenêtre faisait diverger le rendu du serveur et celui du navigateur (bandeau rouge d'hydratation) ; la boucle restait en pause, l'ordre de lecture partant avant que la vidéo n'existe.
- **Vérifié** : typage, lint et 24 tests de l'appli ; dans Chrome, les boucles avancent (3,43 → 4,14 s en 0,7 s), l'ouverture montre Mo de 1,9 s à 4,6 s puis s'efface ; captures regardées à 390 px et 1280 px : ouverture, accueil, recherche vide, tri, mix appris (« Mo is learning your ear: Scale matters most to you so far »), exploration en cours et trouvée, lecteur.
- **Pas vérifié** : sur un vrai téléphone (Expo Go) ; l'exploration avec beaucoup de titres aimés réels.

### La playlist de Maxence dans `main`, la branche d'Eugene en attente, la vitesse mesurée (22 h 47 – 23 h 05)

- **Demande d'Aurian** : mêler les idées de tous (Maxence et Eugene ont poussé des branches), partir de l'interface de l'appli d'Eugene en gardant Mo ; Supabase réglerait-il la lenteur ? Puis : ne pas intégrer tout de suite la branche d'Eugene, et lui envoyer un PDF simple, en anglais, qui explique ses problèmes.
- **Maxence** (`maxence`, d366ff1) : `POST /compte/playlist` écrit la playlist dans le compte Deezer connecté ; 84 tests passent ; intégré tel quel (il partait du `main` du soir). La playlist est créée publique.
- **Eugene** (`perf/mix-head-start`, e1d9299) : de bonnes idées (file d'analyse, la plus récente d'abord ; une demande identique calculée une fois ; appels Deezer en parallèle ; le mix lancé dès le choix d'un titre), mais la branche part du `main` de 16 h 49 : 12 commits de retard et 4 conflits. Trois défauts une fois fusionnée : sa mémoire Deezer est écrite mais jamais relue ; l'appli garde un mix par titres seulement et oublierait les priorités de Vadim ; le départ anticipé est dans l'ancienne route, la longue-vue n'en profiterait pas. Essai de fusion annulé ; le PDF pour lui est sur le Bureau d'Aurian (`keymotion-eugene-branch-review.pdf`), hors du dépôt.
- **Vitesse, mesurée sur un titre jamais analysé** (« Something in the Orange ») : 42,5 s, dont 9 s d'appels à Deezer et environ 33 s d'analyse audio de 15 titres nouveaux sur 17 ; la même demande juste après : 0,07 s ; un titre déjà analysé dont la mémoire Deezer a expiré : 10 s. Supabase ne rendrait aucune de ces deux étapes plus rapide (l'analyse est du calcul, Deezer est limité à 8 requêtes par seconde) ; ce qui accélère : analyser à l'avance les titres de la démo et leurs candidats, garder plus longtemps les réponses Deezer qui ne changent pas, et le départ anticipé d'Eugene.

### Un seul titre suffit, la longue-vue vise large, Mo présente les artistes, Verynext jusqu'au don (20 h 50 – 21 h 45)

- **Demandes d'Aurian** : aller jusqu'au don à l'artiste dans la web app, comme dans l'appli d'Eugene ; la remarque d'un ami (« imposer 3 sons c'est pas forcément judicieux », au minimum un) ; l'idée d'Eugene, une courte présentation Gradium de l'artiste avant ses titres ; pour la longue-vue, ne plus reprendre des titres qu'on connaît, puisqu'on vise large. Et « on ne se base plus vraiment sur la rareté » : la veine n'a pas été touchée.
- **Fait** :
  - la Treasure map prend de 1 à 3 titres ; sur la carte, le chemin part du dernier titre posé jusqu'au trésor ; avec un seul titre, le moteur accorde ses raisons au singulier (« as your song ») ;
  - la Spyglass finit sur « What Mo found » : 5 artistes émergents tirés parmi les 10 plus proches, aucun titre connu ; les noms de la veine ne se répètent plus ;
  - la voix de Mo : `GET /voix` reprend l'appel Gradium du serveur d'Eugene (même voix, WAV, gardé sur le disque) ; la web app la prépare pendant qu'on lit les cartes, la joue au premier « play » d'un artiste, puis enchaîne sur l'extrait ;
  - Verynext dans la web app : `GET /artiste/<id>`, la page de l'artiste (les 500 auditeurs, l'objectif, ses 5 titres, son parcours) et le soutien (chaque mois ou une fois), portés de l'appli d'Eugene avec les mêmes chiffres ; « Demo » à l'écran.
- **Bugs trouvés en route, et leurs frères** :
  - une poignée de main TLS trop lente chez Deezer coupait la connexion sans réponse : l'erreur réseau n'était pas traduite. Le même défaut vivait dans le retour de la connexion Deezer et dans le téléchargement d'un extrait, qui faisait échouer tout le lot. Corrigé à la source pour toute la famille, et le serveur répond toujours ;
  - Gradium refuse une 3e voix en même temps (« Concurrency limit exceeded: 2 active sessions ») : la longue-vue en préparait 5. Le moteur les fait attendre leur tour ;
  - une lecture interrompue par une autre marquait l'extrait d'avant comme expiré : ignoré désormais.
  - le détecteur d'`impeccable`, passé sur les pages en marche : l'étiquette « Emerging artist » (blanc sur le rose du dégradé) n'avait que 3,3:1 de contraste, partout depuis le début ; son rose part maintenant plus profond (`--gem-tag`), 5,05:1 au pire point. Le halo violet sous le bouton principal reste : c'est la lampe de Mo, voulue par `DESIGN.md`.
- **Vérifié** : 81 tests du moteur (15 nouveaux, chacun échoue sans son correctif) ; dans un navigateur, à 1280, 390 et 360 px, avec le vrai moteur, chaque écran regardé : la carte à 0, 1 et 2 titres, la fouille, le mix d'un seul titre, la Spyglass large, la page de Larry Fleet, le soutien jusqu'au don (15 € par mois enregistrés, paliers cochés, « You are listener n° 463 of 500 ») ; la voix de Mo puis l'extrait, seuls, et « Skip to the song » en 1,6 s.
- **Pas vérifié** : la Spyglass avec un vrai compte Deezer ; un vrai téléphone.
- **Pour Eugene** : son appli demande encore au moins 3 titres ; rien de lui sur GitHub depuis 16 h 26.

### La revue finale de la web app, et DESIGN.md (20 h 40 – 20 h 47)

- **Pourquoi** : `impeccable` ne tient une surface pour finie qu'après la revue des captures, le verdict et `DESIGN.md`. Ses relectures passent par des sous-agents, que le `CLAUDE.md` d'Aurian interdit : faites ici, à part, d'après les captures et le contrat.
- **Captures** (`impeccable first-viewport`, 1440 × 900 et 390 × 844) : les premières étaient invalides, prises pendant l'animation d'entrée ; elles montraient un vrai défaut : la phrase et le bouton de l'ouverture partaient invisibles et n'apparaissaient qu'après une seconde. Corrigé : le contenu est visible dès la première image, le mouvement ne fait que le poser. Recapturé : tout passe (le bouton principal est entièrement visible et répond au clic).
- **Revue : fix**, deux corrections :
  - l'oculaire de la longue-vue imitait le laiton avec un dégradé CSS : remplacé par un vrai rendu d'anneau de laiton (GPT Image 2.6), dont le verre est posé dans le trou mesuré ;
  - l'étiquette « Emerging artist » était un surtitre au-dessus du nom : elle est passée sur la pochette.
- **Contre-revue : ship** pour ces deux corrections. La Spyglass (oculaire, ta veine, le mix) a été vérifiée en simulant dans le navigateur la connexion et la progression de la fouille, avec le vrai mix du moteur : ce n'est pas un test de la connexion Deezer.
- **DESIGN.md** et `.impeccable/design.json` écrits d'après le code : 18 couleurs toutes utilisées (deux jetons morts retirés), 5 rôles typographiques, les règles tirées de la revue.

### La web app de démo : Mo qui mine, la Treasure map et la Spyglass (20 h 05 – 20 h 39)

- **Demande d'Aurian** : une web app « béton » et impeccable, qui s'ouvre sur la mascotte en train de miner ; deux parcours, l'exploration guidée (3 titres choisis, les critères) et l'exploration large (3 titres likés très proches entre eux) ; la taupe tient une carte pour l'une, une longue-vue pour l'autre. Ses réponses : une web app dédiée, la Spyglass sur son compte Deezer, Mo généré puis animé, les noms Treasure map et Spyglass.
- **Fait** :
  - Mo généré avec Higgsfield : trois poses (la mine, la carte, la longue-vue) à partir de son rendu, puis une boucle de 5 s où il mine (raccord mesuré à 0,969 sur 1) ; chaque image garde son prompt ;
  - `app/web` (React, Vite, TypeScript) : l'ouverture, la croisée des chemins, la Treasure map (recherche Deezer, les 3 titres posés sur les croix d'une carte au trésor dessinée en SVG, ce qui compte, la fouille), la Spyglass (connexion, l'oculaire où défilent les pochettes de tes favoris, ta veine), « Your mix » (2 émergents tirés parmi 5, raisons, extraits, Remix) ;
  - le moteur : la connexion Deezer (`compte.py`, PKCE comme le kit de l'événement), les favoris par Pipe, la recherche du trio le plus proche (`veine.trio`), la fouille suivie pas à pas (`/longue-vue`) ; `/playlist` et la Spyglass partagent `composer` ;
  - `PRODUCT.md`, la fiche de direction d'`impeccable` (direction fixée par les mots d'Aurian, sans tirage), la marque à jour (Mo choisi, les deux noms).
- **Vérifié** :
  - 66 tests du moteur, dont 9 pour la connexion (le vecteur PKCE de la RFC 7636, l'état à usage unique, le renouvellement du jeton, une réponse 200 avec erreurs) et 3 pour le trio ;
  - « Connect Deezer » renvoie vers `oauth.deezer.com/authorize` avec `scope=all`, le retour `localhost:3000/callback` et le défi S256 ;
  - dans un navigateur, à 1280 × 800, 390 et 360 px : l'ouverture, la croisée, la Treasure map de bout en bout avec le vrai moteur (Rythme puis Basse : Jason Isbell et Ruston Kelly, raisons dans cet ordre, en 23 s), un extrait joué ;
  - le détecteur d'`impeccable` : aucun constat ; typage et construction propres.
- **Corrigé en regardant les captures** : le bord carré de la vidéo d'ouverture, un bouton choisi qui perdait sa couleur au survol, des îles qui ressemblaient à des trous, l'ordre de la carte sur téléphone, un nom d'artiste avec une espace finale (« L2B »), une image de Mo qui débordait.
- **Pas encore vérifié** : la Spyglass avec un vrai compte Deezer (Aurian doit s'y connecter), et sur un téléphone. La revue finale d'`impeccable` et `DESIGN.md` restent à faire.

### Le correctif de l'appli appliqué, et le tirage de Maxence (18 h 42 – 18 h 46)

- **Demande d'Aurian** : « oui vas-y, à fond » pour le correctif (raisons en anglais, Remix, une raison par ligne) ; Maxence demande la partie appli de `n_emergents`.
- **Fait** :
  - le correctif appliqué sur `main` : raisons en anglais, priorités et phrase envoyées ensemble, champ « Tell Keymotion what to change » et bouton « Remix » ;
  - le lecteur affiche une raison par ligne : elles étaient collées en un seul paragraphe (`raisons.join(' ')`) ;
  - `lib/emerging.ts` : l'appli demande 5 émergents au moteur et en tire 2, gardés dans l'ordre du moteur ; un mélange de leurs places, qui finit toujours ; 5 tests.
- **Un faux échec, compris** : le test « chaque artiste peut sortir » échouait. Mon générateur de test (Park-Miller) donne un premier nombre presque nul avec de petites graines, ce qui envoyait toujours le plus proche au fond. Avec `Math.random`, sur 20 000 tirages, chaque artiste sort dans 39 à 41 % des cas, soit 2 sur 5 : le tirage est juste. Générateur remplacé (mulberry32).
- **Vérifié dans un navigateur, avec les 5 titres d'Aurian** :
  - la requête réelle : `langue: "en"`, `n_emergents: 5` ; le moteur rend 5 émergents, l'appli en montre 2, dans l'ordre ;
  - le lecteur : « A dense, full production… », « Chords like yours (85%) », « A bass line that moves like yours (79%) », une par ligne ;
  - Remix « Keep this bass, try something slower » en 1,1 s : les deux réglages tenus, 3 titres possibles, 2 tirés (People Get Old, What If We Don't) ;
  - typage, lint, 17 tests de l'appli ;
  - la clé Gradium de `.env.local` n'est pas dans le code envoyé au navigateur (Expo n'y met que les variables `EXPO_PUBLIC_`).
- **Pour le pitch** : le mix change à chaque fois. Pour retrouver toujours les deux mêmes artistes, mettre `EMERGING_POOL` à 2 dans `lib/emerging.ts`.
- **Pas vérifié** : sur un vrai téléphone.

### Plus d'émergents à la demande, l'idée de Maxence (18 h 34 – 18 h 36)

- **Demande d'Aurian** : appliquer le patch de Maxence (`n-emergents.patch`). `/playlist` accepte `n_emergents`, pour que l'appli en tire 2 au sort et varie la playlist sans sortir de la veine.
- **Vérifié avant** : identique à ce que Maxence a envoyé ; il s'applique proprement sur notre `serveur.py` ; une valeur invalide répond 400.
- **Retouché** : la valeur est vérifiée en tête de requête, avant les appels à Deezer, comme les poids ; un test (2 par défaut, bornes 1 et 10, refus avant Deezer).
- **Vérifié** : 54 tests. Sur les 5 titres d'Aurian : sans le paramètre, rien ne change (« Balade », « GTB ») ; avec 5, cinq émergents classés du plus proche au moins proche (de 0,761 à 0,651) ; « abc » refusé en 0,0 s.
- **Reste côté appli** : le tirage au sort de 2 émergents parmi ceux reçus (pas dans ce patch).

### La mémoire des réponses de Deezer, proposée par un coéquipier (18 h 00 – 18 h 05)

- **Demande d'Aurian** : appliquer un patch d'un coéquipier « pour gagner en temps » (`memoire-deezer.patch`, 38 lignes, dans `engine/keymotion/deezer.py`).
- **Ce qu'il fait** : un même appel à Deezer dans les 10 minutes ne repart pas ; la mémoire rend une copie.
- **Vérifié avant de l'appliquer** :
  - il s'applique proprement, écrit sur notre `deezer.py` actuel ;
  - les erreurs de Deezer lèvent une exception et ne sont jamais gardées ;
  - son hypothèse tient : un lien d'extrait vaut 15,0 minutes (mesuré sur deux titres), et l'appli d'Eugene en redemande un frais au moment de jouer ;
  - nos tests ne passent pas par la mémoire : le seul qui simule Deezer remplace `appel` tout entier.
- **Ajouté** : au-delà de 2 000 réponses gardées, on oublie ce qui a expiré, sinon la mémoire grossirait jusqu'au redémarrage du moteur ; 4 tests.
- **Mesuré** : la même requête `/playlist` prend 12,1 puis 16,1 s sans mémoire, 12,9 puis 0,1 s avec, pour les mêmes titres. 53 tests.
- **Limite** : la page du test d'écoute joue les liens du moteur ; écouter une paire dans les 5 minutes.
- **Les clés d'Aurian** : recréées dans `prive/ia.env` ; la clé Gradium est recopiée dans `app/mobile/.env.local` (ignoré par Git), où `app/server/deploy.sh` la cherche. Le déploiement demande encore l'accès SSH d'Eugene et son jeton `EXPO_PUBLIC_API_TOKEN`.

### Le correctif d'Eugene refait après la fusion (17 h 44 – 17 h 46)

- **Pourquoi** : la fusion des priorités avait changé `recommend.ts` et `playlist.tsx`, et `engine/brancher-l-appli.patch` ne s'appliquait plus (`git apply --check`).
- **Fait** : le correctif refait sur `db13921`, en gardant le travail de Vadim. Raisons en anglais, priorités et commande partent ensemble, et « Remix » garde le classement de l'auditeur. La notice recopie le nouveau correctif.
- **Vérifié** :
  - typage, lint, 12 tests ; `git apply --check` propre sur `db13921` ;
  - la requête exacte de l'appli corrigée, jouée contre le moteur de l'équipe : poids 0,75 et 0,25, les deux réglages tenus, Coal et People Get Old, des raisons en anglais dont la première parle de la batterie.
- **Vérifié, sain** : l'en-tête `Content-Type` ajouté par Vadim déclenche un contrôle CORS préalable dans le navigateur ; le moteur y répond déjà (204), la version web n'est pas cassée.
- **Corrigé au passage** : un réglage anglais s'écrivait « keep : … » ; c'est « keep: … ». Les autres libellés anglais étaient sains.
- **Pas vérifié** : le correctif à l'écran, dans l'appli.

### Les priorités de Vadim, fusionnées dans `main` (17 h 10 – 17 h 35)

- **Demande d'Aurian** : l'idée de Vadim tient la route. L'auditeur choisit lui-même ce qu'il apprécie le plus dans un son, de façon simple, sans voir l'algorithme ; s'il ne sait pas, tous les paramètres comptent autant. « Quelle est l'avancée actuelle ? »
- **Constat** : sa branche `features_preferences` (16 h 42) partait d'un moteur d'avant la ressemblance par couche (16 h 49) et le tempo (17 h 09). Elle recalculait ses propres ressemblances, revenait au choix par la veine sans priorités, et lisait le tempo ressenti retiré. Surtout, son écran n'envoie que les couches classées, alors que le moteur de `main` donnait 1 à une couche absente. Vérifié sur le moteur en marche : « rythme puis basse » partait avec 1 pour l'harmonie, le tempo et la gamme, contre 0,75 et 0,25. L'ordre de l'auditeur était inversé.
- **Fait** :
  - sa branche fusionnée : l'écran de classement, les poids par centroïdes de rang et leur envoi au moteur ;
  - une seule ressemblance, celle de `main`, avec son sens des poids : une couche absente vaut 0 ; rien de classé (ou que des zéros), et chaque couche compte autant ; les poids renvoyés font 1 au total ;
  - les raisons suivent vraiment l'ordre choisi : pour chaque couche classée, un trait de ta veine ou sa ressemblance. Dans les deux versions, un trait de veine passait encore avant la couche classée en premier ;
  - les poids sont vérifiés avant tout appel à Deezer, comme le faisait sa version ;
  - ses tests repris sur le moteur fusionné ;
  - l'appli : conflits résolus en gardant les deux côtés (son écran et le lecteur en feuille d'Eugene ; `viaId` et `similarites`).
- **Corrigé sur son écran, trouvé en le jouant dans un navigateur** :
  - sur le web, rien ne bougeait : chaque zone était un bouton désactivé qui contenait les blocs, et Chrome avalait leurs gestes. Sur le web seulement, la zone n'a plus le rôle de bouton ;
  - le toucher qui sélectionne un bloc atteignait aussi sa propre zone, qui annulait la sélection : seule une autre zone est une cible ;
  - « Nothing ranked: we match on what your songs share most » décrivait l'ancien repli sur la veine : remplacé par « Nothing ranked: every block counts the same. », centré ;
  - le lint signalait la référence du geste : fausse alerte (elle n'est lue que pendant un geste), exception commentée sur cette seule ligne.
- **Vérifié** :
  - moteur : 49 tests ; sur les 5 titres d'Aurian, sans classement, rien ne change (« Balade » 0,761, « GTB » 0,703) ; rythme puis basse : « Balade » (0,782) et « If We Were Vampires » (0,777), première raison sur le rythme ; basse puis rythme : « If We Were Vampires » (0,787) et « Coal » (0,747) ; une couche inconnue refusée en 0,0 s ;
  - appli : typage, lint, 12 tests ; dans un navigateur à 390 px, glisser Rhythm puis toucher Bass et une rangée plus basse donne « Rhythm 75% · Bass 25% », sans erreur dans la console.
- **Pas vérifié** : l'écran sur un vrai téléphone, au doigt.
- **Pour Vadim** : sa branche est dans `main` ; repartir de `main`.

### Le tempo n'est plus divisé par 2 (16 h 51 – 17 h 09)

- **Signalé** : un coéquipier a vu des tempos divisés par 2. Aurian : « on avait déjà réglé le souci, donc à voir ».
- **Cause** : ma règle du « tempo ressenti », écrite cet après-midi sur un seul exemple (Someone Like You, compté 136, vécu à 68). Elle divisait par 2 tout tempo compté au-delà de 130, soit 31 titres sur les 100 de la base : Beat It (136) et Timber (130) devenaient « lents ». La préparation avait réglé la question (« comparer aux deux » lectures, `docs/preparation/faisabilite.md`) ; ma règle l'a fait revenir.
- **Trouvé en cherchant les bugs de la même famille** :
  - le tempo compté tombait en escalier : Beat This! pose ses temps sur une grille de 1/50 s, et on prenait l'écart médian (173 titres, 43 tempos différents) ;
  - comparer dans la lecture la plus proche inversait la commande « plus lent » : 81 face à 125 se relit 162, donc « plus rapide » ;
  - un trait « lent » ou « rapide » reste faux même sans la règle, car Beat This! compte parfois à moitié ou au double (17 titres sous 70, 8 au-dessus de 165).
- **Fait** :
  - le tempo compté est la moyenne des écarts proches de l'écart habituel : précis, et un temps manqué ne compte pas ;
  - plus de tempo ressenti : la ressemblance de tempo compare dans la lecture la plus proche (le tempo, sa moitié ou son double), avec 0,15 octave de pénalité quand il faut changer de lecture ;
  - plus aucun trait de tempo ;
  - « plus lent » et « plus rapide » comparent les tempos comptés, à 10 % de la médiane des favoris.
- **Vérifié** :
  - 46 tests, dont 2 nouveaux : tempo précis malgré l'arrondi et un temps manqué ; deux lectures d'un même tempo reconnues proches ;
  - plus aucun titre étiqueté « lent » dans le jeu de données ;
  - « garde cette basse, plus lent » tient ses deux réglages : Lori McKenna (81) et Dylan Gossett (103), contre 125 pour les favoris ;
  - la playlist à poids égaux ne bouge pas : « Balade » (0,761) et « GTB » (0,703) ; avec la basse à 5, « GTB » (0,742) et Jason Isbell (0,732) passent devant.
- **Pas refait** : les 173 titres déjà mesurés gardent un tempo arrondi, à 2 ou 3 % près, car l'audio n'est pas gardé.
- **Doc** : `docs/analyse-du-son.md`, `docs/projet.md`, `engine/README.md` (limites et pièges), et le README (« Où on en est », clé Gradium, chiffres du jeu de données).
- **Accès IA signalés par Aurian** (Hugging Face, ElevenLabs) : rangés dans une fiche privée hors du dépôt, sans aucune valeur.

### Chaque couche compte autant au départ, et le test porte sur tout le squelette (16 h 30 – 16 h 49)

- **Demande d'Aurian** :
  - « chaque critère doit compter au même niveau au point zéro, car les users sont touchés de manière différente » ;
  - un coéquipier code une pondération selon ce qui touche le plus chaque auditeur ;
  - « sinon les tests seront faux […] la musique c'est pas seulement la basse ».
- **Constat** : avec l'ancien choix, pour ses 5 titres, la basse pesait 3,0, contre 0,92 pour la densité et 1 au plus pour la ressemblance de tempo. Le choix et le test ne regardaient presque que la basse.
- **Fait** :
  - une ressemblance de 0 à 1 par couche (harmonie, basse, rythme, tempo, gamme), sur toutes les mesures, avec des écarts mis à l'échelle de la base ;
  - des poids égaux au point zéro ; `"poids"` est accepté par `/playlist`, `/test-ecoute` et `/similarites` ;
  - chaque titre renvoie `score` et `similarites`, et la nouvelle route `/similarites` note n'importe quels titres ;
  - chaque réponse du test garde les favoris de la personne et les ressemblances des deux titres ;
  - le test d'écoute propose une paire « squelette » (le plus proche face au plus éloigné), puis des paires « couche » (pareils partout sauf sur une couche) ;
  - la veine ne sert plus qu'aux explications.
- **Vérifié** :
  - 45 tests ;
  - sur ses 5 titres, à poids égaux : 1D1R « Balade » (0,761) et JEY BROWNIE « GTB » (0,722) ;
  - avec la basse à 5 : « GTB » et Jason Isbell passent devant ;
  - un poids inconnu est refusé (400) ;
  - les paires : squelette (72 % face à 51 %), tempo (99 % face à 16 %), rythme (89 % face à 38 %), toutes du même voisinage, sans titre réutilisé ;
  - une réponse garde bien les favoris et les ressemblances.
- **Le correctif pour Eugene ne s'appliquait plus**, parce que `playlist.tsx` avait changé. Il est refait et revérifié sur `17d52de` : typage, lint, 8 tests, application propre.
- **Clé Gradium** : elle va dans `app/mobile/.env.local` (ignoré par Git), puis `app/server/deploy.sh` l'envoie au serveur d'Eugene.
- **Pour la pondération** : le contrat est dans `engine/README.md`, section « La ressemblance et les poids ».

### Les priorités de l'auditeur : classer les couches (16 h – 16 h 45)

- **Demande de Vadim** : une interface où l'auditeur hiérarchise ce qu'il veut retrouver dans les nouveaux titres, avec des blocs à déplacer. Deux blocs dans la même rangée comptent autant (0,5 et 0,5), un bloc au-dessus d'un autre compte plus (0,75 et 0,25), un bloc hors du classement vaut 0. La somme des poids vaut 1.
- **Fait** :
  - appli : l'écran `preferences.tsx` (« What should the new songs share with yours? »), ouvert depuis « Your mix » ; les blocs se déplacent au doigt ou par deux touchers ; une barre montre la part de chaque couche ; `lib/priorities.ts` calcule les poids ; `recommend()` les envoie au moteur ;
  - moteur : `POST /playlist` accepte `poids` ; `veine.similarites` donne une ressemblance de 0 à 1 par couche ; les raisons suivent l'ordre choisi.
- **Vérifié** : 4 tests de l'appli (`priorities.test.mjs`) et 4 du moteur (classe `Priorites`), dont : rythme d'abord choisit le titre à la même batterie, basse d'abord choisit le titre à la même basse.
- **Pas encore vérifié** : `npm run typecheck` et l'écran sur un téléphone.

### La page du test d'écoute, et cinq défauts trouvés en la jouant (16 h 00 – 16 h 16)

- **Demande d'Aurian** : « après on passe au test ».
- **Fait** : la page `http://localhost:8787/test`, servie par le moteur (`engine/keymotion/test.html`). Elle déroule le test :
  - un repère pour la personne (jamais son vrai nom) ;
  - 3 à 5 favoris, cherchés sur Deezer ;
  - des paires écoutées à l'aveugle (« Titre A », « Titre B », dans un ordre tiré au hasard), avec le choix A, B ou aucun ;
  - la révélation du trait, seulement après le choix ;
  - le bilan de toutes les personnes.

  Les réponses vont dans la table `retours`. Côté moteur :
  - la paire prend le titre « sans » dans le même voisinage d'artistes que le titre « avec », donc d'un genre proche ;
  - aucun titre ne sert deux fois.
- **Joué de bout en bout dans un vrai navigateur**, captures regardées à 390 px et à 1280 × 800 : recherche, favoris, paires, lecture, choix, révélation, bilan.
- **Trouvé et corrigé en le jouant** :
  - les résultats d'une ancienne recherche restaient cliquables, et une réponse lente pouvait écraser une recherche plus récente ;
  - le même morceau s'ajoutait plusieurs fois, sous ses différents identifiants ;
  - la deuxième paire réutilisait les deux mêmes titres ;
  - le titre le plus écouté d'un émergent peut être un featuring sur le titre d'une star : « HELLO (feat. JEY BROWNIE & Josman) » est un titre de Guy2Bezbar, 566 981 fans. On ne garde plus qu'un titre dont le candidat est l'artiste principal ;
  - une petite fiche d'un artiste connu est écartée en cherchant son nom sur Deezer.
- **Erreur de diagnostic corrigée en route** : j'ai d'abord cru faux les nombres de fans des listes Deezer. Ils sont justes ; le défaut était dans mon code. Après correction, les fans annoncés des 4 artistes des paires correspondent exactement à leurs fiches Deezer.
- **Non reproduit** : un extrait a refusé une fois de se lancer. La page remet maintenant l'icône sur « lecture » et dit pourquoi.
- **Mon erreur** : en écrivant cette entrée, mon script a vidé `REGISTRE.md`. Il l'ouvrait en écriture avant de le lire. Le fichier est restauré à partir de la version commitée et de ma copie de 15 h 52 des deux entrées non commitées de l'autre session (mascotte, outils d'avatar). Ce que cette session aurait écrit dans le registre après 15 h 52 est perdu : à vérifier de son côté.
- **Tests** : 41.
- **Données** : mes réponses d'essai sont effacées. Quelqu'un a commencé un test à 16 h 12 avec l'ancien code : ses paires peuvent contenir un featuring de star.

### Seuil à 50 000, code de branchement pour Eugene, compte rendu de l'analyse (15 h 50 – 16 h 00)

- **Demande d'Aurian** :
  - baisser le seuil « émergent » à 50 000 fans ;
  - le code à copier-coller qu'Eugene pourra brancher ;
  - un compte rendu simple de la façon dont le son est analysé, couche par couche, avec l'outil de chacune ;
  - ensuite, le test d'écoute.
- **Constat** : Eugene avait déjà branché le moteur à 15 h 36 (`recommend.ts`, `EXPO_PUBLIC_ENGINE_URL`), sans l'avoir essayé contre le vrai moteur. Trois trous :
  - les raisons arrivaient en français dans une appli en anglais ;
  - aucun moyen d'envoyer une commande ;
  - le moteur ne comprenait les commandes qu'en français.
- **Fait dans le moteur** :
  - seuil par défaut à 50 000 ;
  - paramètre `langue` (`fr` ou `en`) pour les raisons, la veine et les réglages ;
  - commandes en anglais (« Keep this bass, try something slower ») ;
  - 36 tests, dont un garde-fou qui échoue si un trait n'a pas sa phrase anglaise.
- **Le code pour Eugene** : [`engine/brancher-l-appli.md`](engine/brancher-l-appli.md) et `engine/brancher-l-appli.patch` (97 lignes). Il ajoute `langue: 'en'`, `recommend(seeds, command)`, et un champ « Tell Keymotion what to change » avec un bouton « Remix », aux couleurs du thème.
- **Vérifié** dans une copie jetable du dépôt (dépendances installées, puis copie supprimée) :
  - typage passé, et une erreur glissée exprès est bien attrapée ;
  - lint passé, les 8 tests d'Eugene passent ;
  - le correctif s'applique sur `3de9ef9`.

  L'appel exact de l'appli (POST sans `Content-Type`) a été joué contre le vrai moteur : HTTP 200, CORS ouvert, 5 titres complets, raisons en anglais. « Keep this bass, try something slower » remplace 1D1R par Dylan Gossett.
- **Le compte rendu** : [`docs/analyse-du-son.md`](docs/analyse-du-son.md), couche par couche :
  - mélodie et gamme : tonalité déduite des accords, mélodie pas encore mesurée ;
  - harmonie : lv-chordia, plus nos calculs ;
  - basse : SciPy et librosa, sous 200 Hz, une note par temps ;
  - rythme : librosa, 3 bandes, grille de 16 pas ;
  - tempo : Beat This!.

  Relu contre le code : trois phrases trop belles corrigées avant le commit, sur la durée d'analyse, le seuil de la basse et les références.

### Le jeu de données du squelette, en SQLite (15 h 24 – 15 h 30)

- **Demande d'Aurian** : « pourquoi on a pas une base de données qui recueille les informations clés sur le squelette ».
- **Fait** : `engine/keymotion/donnees.py`, une base SQLite dans `engine/cache/` (ignorée par Git). Ses tables :
  - `morceaux` : les mesures brutes, plus les informations clés en colonnes ;
  - `traits` ;
  - `artistes` : le nombre de fans ;
  - `listes` : la base de comparaison ;
  - `retours` : le test d'écoute.

  Le moteur y lit et y écrit à la place des fichiers JSON. `recalculer()` réapplique les règles à tous les morceaux, et le serveur le fait à chaque démarrage. Nouvelles routes : `GET /donnees`, `GET /donnees/trait`, `POST /retour`, `GET /retours`.
- **Vérifié** :
  - 32 tests (6 nouveaux), y compris le refus d'un retour qui garde un titre hors de la paire ;
  - les 120 fichiers JSON importés, 120 morceaux, et la base de 100 titres conservée ;
  - la playlist relue depuis SQLite donne le même résultat, en 6,4 s ;
  - 172 artistes notés avec leurs fans ;
  - ma ligne d'essai dans `retours` est effacée.
- **Trouvé en interrogeant la base** : « émergent » veut dire « peu suivi sur Deezer ». Kacey Musgraves (81 981 fans) et Lainey Wilson (58 498) passent sous le seuil.

  Le rang de popularité de Deezer ne les sépare pas non plus : 644 504 pour Kacey Musgraves, contre 708 113 pour Fallon (Deezer Next). L'hypothèse est testée et réfutée avant tout code.

  Pour la démo : seuil à 50 000 et vérification à la main. À trancher par l'équipe.

### Le moteur d'analyse marche (15 h – 15 h 24)

- **Demande d'Aurian** :
  - « niveau song analysis, on est au point ou pas ? c'est le cœur du travail » ;
  - mettre le code, ses fonctions et son architecture sur GitHub ;
  - pourquoi pas de base de données du squelette ?
  - prendre en compte l'avis de Codex : le test d'écoute, basse et accords séparés, une commande qui change la suite, un planning de 26 heures.
- **Constat de départ** : aucune ligne d'analyse dans le dépôt. L'appli choisit les émergents par nombre de fans, sans rien écouter. Les outils de la préparation tournent encore sur l'ordinateur.
- **Fait** : [`engine/`](engine/README.md), du code neuf :
  - `squelette.py` mesure un extrait ;
  - `veine.py` trouve la veine et choisit ;
  - `cache.py` ne mesure qu'une fois, en 3 processus ;
  - `deezer.py` parle à Deezer ;
  - `serveur.py` est l'API pour l'appli ;
  - 26 tests ;
  - la base de comparaison : les 100 premiers titres du classement Deezer, en 3 à 4 minutes.
- **Mesuré** :
  - par extrait, avec les modèles chargés : 1,3 s pour les accords et 1,1 s pour les temps ;
  - 8 références justes (années 50, boucle pop, andalouse, tempos 73 à 120) ;
  - sur les 5 titres validés à l'oreille, la veine sort « la basse descend » à 5 sur 5, contre 17 % dans la base ;
  - les émergents : 1D1R et Lori McKenna ;
  - « garde cette basse, plus lent » donne Lori McKenna et Dylan Gossett ;
  - 58 s la première fois, 6 s en cache.
- **Bugs trouvés et corrigés** :
  - mon propre réglage « deux descentes de basse », posé pour écarter un Despacito supposé faux positif, écartait 4 des 5 titres validés : la règle d'origine est rétablie, avec un test de non-régression ;
  - Vacra était proposé comme émergent : c'était une autre fiche Deezer du même nom.
- **Bugs cousins** (même cause, cherchés et corrigés) :
  - le trait « rapide » ne pouvait jamais apparaître : retiré ;
  - les boucles écrites en mineur ne se reconnaissaient pas : elles se cherchent maintenant aussi dans la majeure relative. Sans effet sur la base (2 % avant comme après), donc ce n'est pas la cause de la rareté des boucles ;
  - un même morceau sous plusieurs identifiants comptait plusieurs fois : dédoublonné ;
  - deux autres comparaisons d'artistes se faisaient par identifiant ;
  - la raison citait un titre absent de la playlist.
- **Ce que l'avis de Codex a changé** :
  - la basse et les accords sont mesurés séparément : sur les 5 titres, la basse descend 5 fois sur 5, les accords 1 fois ;
  - les réglages par phrase ;
  - `POST /test-ecoute` fournit les paires du test.

  Le planning de `docs/projet.md` était déjà juste (gel dimanche 10 h) ; la note de l'ancienne architecture est corrigée.
- **À faire** : brancher l'appli (`recommend.ts`) ; la base de données SQLite du squelette ; le test d'écoute avec 4 personnes ; les candidats depuis le jeu de données d'Unaite.


### Keymotion, et la doc alignée sur l'appli d'Eugene (14 h 45 – 14 h 55)

- **Demande d'Aurian** : le produit s'appelle Keymotion ; l'appli a été déployée.
- **Fait** :
  - le nom Keymotion est dans le README, `docs/projet.md` et `docs/marque.md` : un seul mot, K majuscule ;
  - la doc décrit l'appli réelle d'Eugene : le parcours, Verynext pour la page de soutien, le récap pour la pub audio, et ce qui reste provisoire. Ses libellés sont cités en anglais, comme à l'écran ;
  - le commit d'Eugene est intégré sans perdre l'entrée « chef marketing », qui n'était pas encore commitée.
- **Relu dans l'appli** :
  - le relais vers l'API Deezer a une destination fixe (`api.deezer.com`) et ne fait que lire : c'est conforme au guide ;
  - la playlist suit encore une règle provisoire (`mix.ts`) : 3 artistes populaires proches de tes choix, puis jusqu'à 9 émergents. La règle de Keymotion est 3 titres que tu aimes déjà + 2 titres d'artistes émergents ;
  - l'appli s'affiche sous le nom « Deezer Verynext » (`app.json`).
- **L'adresse du déploiement** n'est pas dans le dépôt, qui n'a aucun fichier de déploiement : elle est à ajouter au README.
- **Le nom existe ailleurs**, hors du streaming musical : une appli Windows de clavier, un événement au Sénégal, un artiste et un album sur Apple Music. Les liens sont dans `docs/marque.md`.
- **À faire** : l'adresse du déploiement ; le nom affiché par l'appli ; la règle 3 + 2 ; la connexion Deezer ; le crédit Gradium ; l'accès au jeu de données.

### Le serveur sur k3s et l'agent du récap (16 h – 17 h)

- **Demande d'Eugene** : déployer sur son VPS (`ssh ionos`) avec k3s ; des conteneurs à la demande pour le récap, qui réutilisent les médias existants au lieu de générer des images, avec le jeton Claude de Happy déjà présent sur le VPS ; la promo aussi quand on passe un morceau aimé ; quatre angles pour les promos courtes ; la dernière diapo du récap parlée ; l'appli s'appelle Keymotion ; comparer les basses par un filtre.
- **Fait** :
  - `app/server` : un serveur Node avec `/voice` (Gradium), `/bass` (8 secondes sous 200 Hz, une octave plus haut) et `/recap` ;
  - `/recap` lance un **job Kubernetes** par récap : un agent Claude sans autre outil que la lecture de l'API Deezer, qui reformule les diapos et choisit une pochette par artiste. Sa réponse est vérifiée, et retombe sur la diapo de l'appli au moindre écart ;
  - k3s installé sur le VPS sans son routeur (les ports 80 et 443 restent à Caddy), les autres services du VPS n'ont pas bougé ;
  - dans l'appli : le bouton « Compare the bass lines », la promo au passage d'un morceau, les quatre angles, la dernière diapo parlée, le nom Keymotion.
- **Vérifié** : dans un navigateur, à travers un tunnel SSH vers le VPS : la comparaison des basses, la promo au passage, et un récap reformulé par l'agent avec une pochette, prêt en 20 secondes environ.
- **Problème** : l'adresse publique (`sslip.io`) est bloquée par le réseau de Deezer (catégorie « Dynamic DNS »). Il faut un vrai nom de domaine, ou les données mobiles, pour une appli installée.
- **Pas vérifié** : sur le téléphone, que la voix et les basses s'entendent.

### L'appli : lecteur complet, promo parlée, soutien libre (15 h – 15 h 40)

- **Demande d'Eugene** : audio en anglais ; une promo après le morceau, pas avant, longue les premières fois puis courte ; un montant de soutien libre et sa place parmi les soutiens ; la page de soutien accessible depuis le morceau ; une playlist qui survit au redémarrage ; un récap qui dépend de ce qui a vraiment été écouté.
- **Fait** :
  - le lecteur complet (pochette, barre de lecture, précédent / suivant, favori, la raison du morceau, et le bloc de soutien pour un artiste émergent) ;
  - la promo parlée par Gradium (voix « Garrett »), après un morceau émergent aimé et écouté jusqu'au bout : 3 fois en version longue, puis en une phrase ;
  - la clé Gradium reste côté serveur (route `/voice`), dans `app/mobile/.env.local`, ignoré par Git ;
  - le soutien à montant libre, mensuel ou en une fois, avec le palier débloqué et le rang parmi les soutiens ;
  - la page d'artiste : le compteur « auditeur n° x sur 500 » (le seuil où Deezer double la rémunération), l'objectif, le parcours des objectifs passés ;
  - le récap ne cite plus que les morceaux écoutés ou aimés ;
  - tout est gardé sur le téléphone ; les liens d'extraits, qui expirent en 15 minutes, sont redemandés à chaque lecture ;
  - `recommend.ts` appelle le moteur si `EXPO_PUBLIC_ENGINE_URL` est renseignée.
- **Vérifié** : le parcours complet dans un navigateur, promo comprise à l'écran ; la route `/voice` rend bien un fichier audio de Gradium en 1,3 seconde ; 8 tests. **Pas vérifié** : que la voix s'entend sur le téléphone, et l'appel au moteur réel.
- **Données fictives** : objectifs, parcours, nombre d'auditeurs et autres soutiens sont inventés à partir de l'identifiant de l'artiste, et la page le dit.

### L'application de démo, première version

- **Demande d'Eugene** : une application Expo qui ressemble à Deezer et qui porte tout le parcours de la démo, en commençant par Verynext, la plateforme de soutien aux artistes émergents.
- **Fait** : `app/mobile`, avec trois onglets (Musique, Recherche, Verynext), la playlist générée, le récap en écrans successifs, la page d'artiste Verynext et la feuille de soutien. Recherche, classements et extraits de 30 secondes viennent de l'API publique de Deezer ; rien n'est stocké dans le dépôt.
- **Ce qui est provisoire** : la recommandation (artistes similaires, les moins suivis d'abord), le récap (texte fabriqué sur le téléphone, sans voix), et les données Verynext (objectifs, paliers et soutiens inventés, aucun paiement). Chacun a un seul fichier à remplacer, voir [`app/README.md`](app/README.md).
- **Vérifié** : le parcours complet dans un navigateur, de la sélection des morceaux jusqu'au don, la compilation pour iOS, et le lancement sur un téléphone Android (recherche, sélection et playlist). Pas encore essayé sur iPhone.

### Claude devient chef marketing : la chaîne vidéo et visuels est installée (13 h 30 – 14 h)

- **Demande d'Aurian** : être le chef marketing du projet (visuels, vidéos, vendre les idées), et chercher sur le web puis installer les skills Claude Code qui font les meilleures vidéos, en sachant qu'il a Higgsfield et tryholo.ai.
- **Ce qui existait déjà sur l'ordinateur** : le CLI `higgsfield` 1.2.2 connecté (plan Plus, 898 crédits), `ffmpeg` 9.1, Node 24, Chrome, et le skill `higgsfield-expert` (l'art d'écrire les prompts).
- **Installé dans `~/.claude/skills`** (35 skills, choisis parmi les dépôts officiels et l'index « awesome-claude-video-skills », qui note chaque dépôt en sécurité ; rien dans ce dépôt) :
  - génération d'images et de vidéos IA : les 9 skills officiels Higgsfield (`higgsfield-generate`, `higgsfield-brandkit`, `higgsfield-youtube-thumbnail`, `higgsfield-faceless-video`…) ;
  - motion design en code : 7 skills officiels HyperFrames (dont `slideshow`, un deck de pitch avec notes du présentateur, et `reverse-any-video`, qui recopie le style d'une vidéo modèle) et 7 skills officiels Remotion ;
  - vidéo expliquée avec une voix fabriquée sur l'ordinateur, sans clé : `explainroo` (1er du test comparatif du 11 octobre 2026) ;
  - montage : `editor` (MakeMyClip : coupe les silences et les reprises, sous-titres, format 9:16, export Final Cut, Resolve, Premiere) ;
  - shorts et angles : `studio-script` (22 formules d'accroches, FR et EN), `short-editing`, `studio-setup`, `steal` (mesure le style d'un reel modèle) ;
  - marketing : `product-marketing`, `launch`, `social`, `video`, `ad-creative`, `sales-enablement`.
- **Piège trouvé** : il y a deux « Holo ». **tryholo.ai** est un service marketing (Brand DNA, rédaction et publication des pubs, posts, e-mails sur approbation) **sans API ni skill** : c'est notre canal de diffusion, on y colle ce qu'on produit. Le MCP `holo` de Claude Code est H Company, une autre société (agents qui pilotent un ordinateur).
- **Voix et transcription en français prêtes** : `espeak-ng` 1.52 et `whisper.cpp` (Homebrew), les modèles de voix d'explainroo (1 Go, dans `~/.cache/explainroo/`) et le modèle Whisper `small` multilingue pour MakeMyClip ; `explainroo doctor --language fr` et `makemyclip doctor` répondent tout « ready ».

### L'idée évolue, les ressources Deezer sont ouvertes, tout est documenté pour tous (13 h 15 – 14 h 30)

- **Demande d'Aurian** :
  - garder en local les scripts de préparation, et s'assurer qu'on a tout avant de supprimer l'ancien dépôt ;
  - mettre ce dépôt à jour avec l'idée qui a évolué : un jeu de données, une playlist de 5 titres (3 d'artistes connus que l'auditeur aime, 2 d'artistes émergents dans sa veine), une pub faite avec Gradium pour présenter un des artistes émergents, une plateforme de rémunération en données fictives, et Deezer Next comme piste pour le pitch ;
  - exploiter les ressources de Deezer Access sans mettre les secrets en clair dans la conversation ;
  - tout documenter pour qu'un collégien comprenne.
- **Sauvegarde de la préparation**, dans `~/Desktop/deezer`, inventaire dans son `SAUVEGARDE.md` :
  - GitHub n'avait rien de plus que la copie locale : une seule branche, aucun tag, wiki, version publiée, ticket, PR, exécution Actions ni fork ;
  - les 23 fichiers de scripts sont restaurés depuis le commit `929880c`, identiques octet pour octet ;
  - l'historique tient en un seul fichier (`git bundle`), vérifié par un clone : 14 commits ;
  - les données et résultats restés dans le dossier temporaire de Claude sont copiés : Chordonomicon, extraits, pistes séparées, résultats JSON, versions exactes des bibliothèques ;
  - les 326 fichiers ont une empreinte SHA-256, et la vérification passe sans échec.
  - **L'ancien dépôt peut être supprimé.**
- **Ressources Deezer**, lues par un script qui ne montre jamais les secrets. Il les lit dans le fichier d'Aurian et range tout dans `prive/` (ignoré par Git, lisible seulement par sa session) :
  - prêts : connexion PKCE, connexion serveur au catalogue, compte Premium, `.env` des kits, jeton JFrog (jusqu'au 30 novembre, 17 h 06) ;
  - **pas attribué** : le crédit Gradium ;
  - le jeu de données est sur la plateforme Unaite, à part : rang de popularité, empreinte audio et empreinte d'écoute de chaque morceau. **Accès à demander au staff Unaite** ;
  - **contrainte** : la connexion Deezer n'accepte que `http://localhost:3000/callback`, donc la démo tourne sur un ordinateur, pas sur Vercel ;
  - **après le hackathon** : tout supprimer, puis signer l'annexe de suppression.
- **Faits vérifiés pour le pitch**, sources dans `docs/projet.md` :
  - Deezer Next : depuis 2017, de la visibilité et du mentorat, pas de paiement direct trouvé ; 5 des 9 artistes de 2025 entrés dans le top 100 ;
  - fans sur Deezer : 6 des 8 artistes Deezer Next 2025-2026 retrouvés en ont moins de 100 000, contre plus d'un million pour les artistes connus ;
  - Artist-Centric : double bonus à partir de 1 000 écoutes par 500 personnes en un mois, et second bonus pour les titres que les fans choisissent activement ;
  - concurrence : Spotify Marquee demande au moins 5 000 auditeurs par mois, et Discovery Mode retire 30 % des revenus.
- **Documentation** : `README.md` et `docs/projet.md` écrits pour un collégien, avec un lexique ; `docs/ressources-deezer.md` ; `docs/marque.md` fixe les mots du projet (cinq couches, ta veine, la playlist 3 + 2, artiste émergent).
- **Préparation importée** dans `docs/preparation/` (idée, faisabilité, concept, architecture, registre), liens réparés. Un écart de canon est corrigé : `architecture.md` parlait de « trois familles de critères » là où le concept en compte cinq.
- **Pièges rencontrés** :
  - le portail Unaite refuse une connexion qui n'annonce pas sa provenance (erreur 403) : il faut envoyer l'en-tête `Origin`, comme un navigateur ;
  - le `.npmrc` téléchargé contient le jeton JFrog en clair : `.npmrc`, `pip.conf` et `.pypirc` sont ajoutés au `.gitignore`, avec `prive/` et les `.rtf`.
- **À faire maintenant** : demander le crédit Gradium et l'accès au jeu de données ; choisir le kit ; trancher les décisions listées dans `docs/projet.md`.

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
