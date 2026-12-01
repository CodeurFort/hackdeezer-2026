# Keymotion, expliqué simplement

Mis à jour le dimanche 29 novembre 2026 à 8 h 41. Tout ce qu'on sait du projet et où on en est. C'est écrit pour qu'un collégien comprenne : chaque mot technique est expliqué la première fois, et le [lexique](#lexique) les reprend tous.

## En une phrase

**Keymotion** trouve **dans quelle veine tu aimes la musique** en regardant le squelette des morceaux que tu écoutes, puis te présente **deux artistes qui débutent** dans cette veine, et te donne un moyen simple de **les soutenir**.

## Le problème

- **Pour toi.** Les applis te proposent surtout des artistes qui ressemblent à ceux que tu écoutes déjà, ou ce que tout le monde écoute. Elles ne te disent presque jamais *pourquoi* un morceau te plaît.
- **Pour les artistes qui débutent.** Ils sont noyés dans la masse. En juin 2026, les titres fabriqués par IA ont dépassé la moitié des nouveaux morceaux envoyés à Deezer chaque jour : environ 90 000 par jour ([Deezer, juillet 2026](https://newsroom-deezer.com/fr/2026/07/musique-ia-depasse-50-pourcent-uploads-deezer/)).
- **Payer pour se faire entendre ne marche pas pour eux.** Chez Spotify, la pub la plus visible (Marquee, un écran entier à l'ouverture de l'appli) n'est ouverte qu'aux artistes qui ont au moins 5 000 auditeurs par mois dans le pays visé. L'autre outil (Discovery Mode) les met en avant, mais Spotify garde alors 30 % de ce que rapportent ces écoutes ([CD Baby, avril 2026](https://diymusician.cdbaby.com/music-promotion/spotify-for-artists-campaign-kit/)).

## Le parcours

```mermaid
flowchart LR
    A["Les morceaux<br/>que tu aimes"] --> B["Ta veine<br/>(leur squelette commun)"]
    B --> C["Ta playlist<br/>tes 1 à 3 titres + 2 artistes émergents<br/>(5 émergents avec la longue-vue)"]
    C --> D["La pub audio<br/>présente l'un des deux"]
    D --> E["La page de soutien"]
```

1. **On écoute les morceaux que tu aimes.** Sur la carte au trésor, tu en choisis de 1 à 3 ; avec la longue-vue, tu connectes ton compte Deezer et on lit tes titres favoris.
2. **On trouve ta veine.** On analyse le squelette de chaque morceau, puis on cherche ce qui revient chez toi plus souvent que chez tout le monde.
3. **On te fait une playlist.** Avec la carte au trésor : les titres que tu as choisis (de 1 à 3), puis 2 titres d'artistes émergents (qui débutent) choisis parce qu'ils sont dans ta veine. Avec la longue-vue : 5 titres d'artistes émergents, et aucun que tu connais déjà, puisque Mo part déjà de tes favoris.
4. **Mo te présente chaque artiste émergent**, juste avant son titre. Une voix fabriquée avec Gradium te dit qui c'est, combien de fans cet artiste a déjà, et ce que sa musique a en commun avec la tienne.
5. **Tu peux le soutenir.** Un bouton t'emmène sur sa page de soutien, Verynext. Pour la démo, ses chiffres sont fictifs, et c'est écrit à l'écran.

## L'appli aujourd'hui

**L'appli de la démo, c'est l'appli d'Eugene** (décision d'Aurian, le 28 novembre à 23 h 20), avec Mo comme mascotte et ce que notre première web app avait de mieux. Elle marche dans un navigateur et sur les téléphones : sur Android, on l'installe (un fichier APK) ; sur iPhone, elle s'ouvre dans l'appli Expo Go depuis l'ordinateur de démo, faute de compte Apple Developer. Le code et la façon de la lancer sont dans [`app/README.md`](../app/README.md). L'appli est en anglais ; ses boutons sont cités tels quels.

- **L'ouverture** : Mo, la taupe, mine une veine de cristaux. Puis l'accueil : le nom Keymotion, dessiné dans la police de l'appli (la barre du t est une lame de pioche, le point du i une gemme) et, sur téléphone, la bannière « Your mix » avec Mo habillé comme tu l'as choisi (« Dress Mo » : poses, pelages, accessoires). Derrière lui, cinq veines de minerai, une par couche du squelette, s'allument avec la musique (l'idée d'Eugene).
- **Deux parcours** :
  - **la carte au trésor** (Treasure map) : tu poses de 1 à 3 morceaux sur un parchemin ; pendant que le moteur cherche, Mo **trie des gemmes** (d'un tas de toutes les couleurs, il sort un petit tas d'une seule couleur, la tienne). Le mix : tes titres, puis 2 artistes émergents ;
  - **la longue-vue** (Spyglass) : tu connectes ton compte Deezer et Mo part des titres que tu y as aimés (ou, si tu le demandes, de ce que tu as aimé dans l'appli) ; pendant qu'il cherche, il **creuse un tunnel**, un sac de gemmes sur le dos. Il ramène 5 artistes émergents, et aucun titre que tu connais déjà.
- **Le Mix** : une chanson par écran, qu'on fait défiler ; chaque artiste émergent a sa carte, avec ses raisons, ses fans et « Support ». **Save to Deezer** enregistre le mix comme playlist dans ton compte Deezer.
- **Mo au téléphone** : après 45 secondes de visite, Mo t'appelle (« Mo is calling »), ou tu l'appelles toi-même avec « Talk to Mo ». C'est une vraie conversation, avec sa propre voix (ElevenLabs) qui change avec son humeur, et ses mots écrits en sous-titres ; il peut poser un titre sur ta carte, en enlever un, lancer le mix ou jouer un morceau.
- **L'onglet Stats** montre ce que Mo a appris de ton oreille, sans rien te demander : son attention en 100 gemmes, une couleur par couche du squelette, et ce que pèse chacun de tes gestes.
- **Plus d'écran de préférences.** Les gens ne veulent pas réfléchir à ce qu'ils aiment dans un son : Mo l'apprend en les regardant écouter. Réécouter un titre depuis le début, l'écouter longtemps, l'aimer, l'ajouter à sa playlist le rapprochent des prochains mix ; le quitter en moins de 10 secondes les en éloigne. Chaque geste renforce les couches du squelette où ce titre ressemblait le plus à tes choix.
- **La fin du parcours** : quand tu as aimé le titre d'un artiste émergent, une courte phrase dite par la voix Gradium te rappelle comment l'aider. À la fin de la playlist, « Watch the recap » lance le **récap**, des écrans qui défilent comme une story : une IA (un agent Claude sur le serveur d'Eugene) en réécrit les phrases, et l'un d'eux est dit à voix haute. La page **Verynext** de l'artiste montre ses titres, l'objectif pour lequel il réunit de l'argent, et comment l'aider : un soutien chaque mois ou un don.

Ce qui est encore provisoire :

- **Verynext** : les objectifs, les paliers et les soutiens sont inventés, et il n'y a aucun paiement ; c'est écrit à l'écran.
- **La connexion à ton compte Deezer** marche dans le navigateur et sur le téléphone, mais n'a pas encore été essayée avec le compte d'un vrai auditeur.
- **Pas encore fait** : écouter les morceaux en entier (on n'a que les extraits de 30 secondes).

**La première web app** ([`app/web`](../app/web/README.md), samedi 28 novembre au soir) reste dans le dépôt : c'est elle qui a inventé l'ouverture de Mo, la carte au trésor et les cartes gemmes, et son serveur sert encore à la connexion Deezer dans le navigateur.

## Le moteur aujourd'hui

Le moteur, c'est le programme qui écoute et qui choisit. Il est dans [`engine/`](../engine/README.md), et il marche depuis le 28 novembre à 15 h 24.

- **Il retrouve seul ce que tu as entendu.** Sur les 5 titres où Aurian avait entendu la basse descendre, il trouve « la basse descend marche par marche » à 5 sur 5. Seulement 17 % des 100 titres du classement Deezer l'ont : le hasard ne ferait ça qu'environ une fois sur 7 000.
- **Il choisit sur tout le squelette.** Chaque titre candidat reçoit une note de ressemblance par couche (harmonie, basse, rythme, tempo, couleur). Au départ, chaque couche compte autant ; ensuite, les poids suivent ce que Mo apprend de tes gestes (au début, un écran de Vadim te les faisait classer ; il a été retiré le 28 novembre au soir). Pour tes 5 titres, à poids égaux, il propose 1D1R (« Balade », 10 742 fans) et JEY BROWNIE (« GTB », 18 461 fans), en disant pourquoi : « La basse descend marche par marche, comme dans « Fille à Papa » ».
- **Il suit les poids qu'on lui donne.** Rythme d'abord, puis basse : il propose 1D1R (« Balade ») et Jason Isbell (« If We Were Vampires »), et la première raison parle du rythme. Basse d'abord : Jason Isbell et Dylan Gossett (« Coal »), et la première raison parle de la basse.
- **Il obéit à une phrase.** « Garde cette basse, essaie quelque chose de plus lent » propose Dylan Gossett (« Coal », 103 battements par minute) et Lori McKenna (« People Get Old », 81), plus lents que tes titres (125), avec la même basse.
- **Il sépare la basse et les accords.** Sur ces 5 titres, c'est la basse qui descend (5 sur 5), pas les accords (1 sur 5) : la veine est dans la ligne de basse.
- **Il prépare le test d'écoute** : deux titres proches, dont un seul a le trait de ta veine.
- **Il garde tout dans notre jeu de données.** C'est une base SQLite sur l'ordinateur : chaque morceau analysé y entre avec les informations clés de son squelette (tonalité, tempo, mouvements de la basse, rythme), plus le nombre de fans des artistes et les résultats du test d'écoute. On peut lui poser des questions, par exemple « quels titres d'artistes émergents ont la basse qui descend ? ». Le 28 novembre à 17 h 06 : 173 morceaux et 489 artistes ; le 29 novembre à 8 h 41 : 888 morceaux et 4 203 artistes.

**Attention à « émergent ».** Le moteur juge avec le nombre de fans sur Deezer. Or Kacey Musgraves, une star de la country américaine, n'a que 81 981 fans sur Deezer, parce que son public n'est pas là. Pour le moteur, elle passe pour émergente. Aurian a donc fixé le seuil à 50 000 fans, et on vérifie quand même à la main les deux artistes proposés. Plus tard, il faudra une information extérieure à Deezer.

**Le test d'écoute** vérifie la question la plus importante, posée par Codex : quand on te fait écouter deux titres inconnus et proches, gardes-tu plus souvent celui qui partage ta veine ? La page est sur `http://localhost:8787/test`, sur l'ordinateur qui fait tourner le moteur :
- tu choisis 3 à 5 morceaux que tu aimes ;
- tu écoutes deux titres à l'aveugle et tu en gardes un, ou aucun ;
- ensuite seulement, on te dit lequel partageait ta veine.

Chaque réponse est gardée, et le bilan de tout le monde s'affiche à la fin.

L'appli l'appelle depuis le 28 novembre au soir. Pour que le mix arrive vite, il n'attend les analyses des titres candidats que 8 secondes, puis continue avec celles qui sont prêtes (l'idée d'Eugene, le 29 novembre).

Ce qu'il ne fait pas encore : mesurer la mélodie, reconnaître de façon fiable les boucles de 4 accords, et prendre ses candidats dans le jeu de données d'Unaite.

## Le squelette du son

Un morceau, c'est comme un corps. Il y a ce qu'on remarque tout de suite : la voix, le style, le genre. Et il y a ce qui le tient debout, en dessous : **le squelette**. Il a cinq couches.

| Couche | Ce que c'est | Un exemple de ce qu'on mesure |
| --- | --- | --- |
| Mélodie et gamme | l'air qu'on fredonne, et les notes qu'il utilise, qui donnent une couleur plutôt lumineuse ou plutôt sombre | des notes seules ou des accords ; des notes qui « frottent » avant de se poser (les appoggiatures, celles qui donnent des frissons chez Adele) |
| Harmonie | les accords (plusieurs notes jouées ensemble) et l'ordre dans lequel ils s'enchaînent | une suite qu'on retrouve d'un morceau à l'autre ; des accords enrichis (septièmes, neuvièmes) ; un accord tenu longtemps ou changé souvent |
| Basse | la ligne la plus grave | elle monte, elle descend marche par marche, elle saute ; une basse de rap (808) ou une basse qui vibre (reese) |
| Rythme | la batterie et les percussions : le « boum » (kick), le « tchak » (caisse claire), le « tss » (charleston), et les silences entre eux | une musique pleine ou aérée ; des coups placés entre les temps, qui donnent envie de bouger |
| Tempo | la vitesse | les battements par minute ; un morceau compté à 144 peut se ressentir à 72, et Keymotion accepte les deux lectures |

**Comment on mesure** (le détail, couche par couche et outil par outil, est dans [`analyse-du-son.md`](analyse-du-son.md)). On part de l'extrait de 30 secondes que Deezer laisse écouter. Un premier programme sépare les instruments (voix, batterie, basse, le reste), comme si on démontait un gâteau couche par couche. D'autres programmes reconnaissent ensuite les accords, les notes et les temps, c'est-à-dire les pulsations sur lesquelles on tape du pied. Tous ces programmes sont des outils libres ; notre code qui les assemble s'écrit pendant le hackathon.

## Ta veine

C'est le mot d'Aurian. **Ta veine, c'est ce que les morceaux que tu aimes ont en commun dans leur squelette, plus souvent que chez tout le monde.**

Exemple : 4 de tes 5 morceaux préférés ont une basse qui descend marche par marche, alors que c'est rare dans le reste de la musique. C'est un trait de ta veine. On compare toujours avec le reste du catalogue, sinon on ne trouverait que des banalités : presque toutes les chansons ont une batterie.

Ta veine ne dépend pas du genre. Une basse qui descend se retrouve dans le rap d'aujourd'hui comme chez Ray Charles en 1961 : c'est pour ça qu'elle peut te faire découvrir des artistes que les genres ne t'auraient jamais montrés.

## Le jeu de données

Pour trouver des artistes émergents dans ta veine, il faut un grand tableau de morceaux à comparer : un **jeu de données**. Le nôtre a deux parties.

1. **Le jeu de données de Deezer**, fourni pour le hackathon sur la [plateforme Unaite](https://hackdeezer.unaite.fr/info). Pour chaque morceau, il donne :
    - le titre, l'album et l'artiste ;
    - un **rang de popularité**, de 1 (le moins écouté) à 1 000 000 (le plus écouté) : c'est lui qui dit qui est connu et qui débute ;
    - une **empreinte audio** : une liste de nombres qui résume le son du morceau. Deux morceaux qui sonnent pareil ont des empreintes proches ;
    - une **empreinte d'écoute** : des morceaux souvent écoutés ensemble ont des empreintes proches ;
    - un extrait des paroles, quand il existe.
2. **Nos mesures du squelette**, qu'on ajoute nous-mêmes. Séparer les instruments prend environ 23 secondes par extrait sur un ordinateur portable, donc on ne peut pas tout analyser. On fait en deux temps :
    1. l'empreinte audio repère vite, dans tout le jeu de données, les morceaux d'artistes émergents qui sonnent comme les tiens ;
    2. on analyse le squelette de ces quelques dizaines de candidats seulement, pour confirmer qu'ils sont dans ta veine et pouvoir dire pourquoi.

**Qui est « émergent » ?** C'est une règle à fixer ensemble. Pour se donner une idée, voici le nombre de fans sur Deezer d'artistes que Deezer a choisis pour son programme Deezer Next, comparés à des artistes connus (API publique Deezer, 28 novembre 2026) :

| Artiste | Statut | Fans sur Deezer |
| --- | --- | --- |
| Fallon | Deezer Next 2026 | 5 108 |
| Heroe | Deezer Next 2026 | 11 942 |
| Sherifflazone | Deezer Next 2025 | 15 867 |
| Victorien | Deezer Next 2025 | 16 780 |
| Miki | Deezer Next 2025 | 58 124 |
| Marguerite | Deezer Next 2025 | 78 922 |
| Timar | Deezer Next 2026 | 180 712 |
| RnBoi | Deezer Next 2025 | 336 168 |
| Angèle | Deezer Next autrefois, aujourd'hui grand public | 1 768 985 |
| PLK | Deezer Next autrefois, aujourd'hui grand public | 2 440 335 |
| Aya Nakamura | grand public, pour comparer | 2 802 523 |

Six des huit artistes Deezer Next 2025-2026 retrouvés ont moins de 100 000 fans ; les artistes connus en ont plus d'un million. Attention : on a cherché par nom, et le premier résultat peut être un homonyme. Il faut le vérifier avant d'utiliser ces chiffres au pitch.

## Ta playlist

- **Sur la carte au trésor, les titres que tu as choisis (de 1 à 3).** Ils servent de repères : la playlist sonne comme chez toi, et les nouveaux venus arrivent entre deux morceaux que tu adores. Un seul titre suffit : Mo cherche alors ce qui lui ressemble (l'idée d'un ami d'Aurian, le 28 novembre au soir).
- **2 titres d'artistes émergents sur la carte, 5 avec la longue-vue**, tirés au sort parmi les plus proches de ta veine (5 pour la carte, 10 pour la longue-vue, l'idée de Maxence). Jamais deux fois le même artiste.
- **Avec la longue-vue, aucun titre que tu connais déjà.** Mo part de tes favoris : te les repasser ne t'apprendrait rien, et on vise large (décidé par Aurian le 28 novembre au soir).
- **Chaque titre porte sa raison**, tirée des mesures : « la basse descend comme dans tes favoris », « des accords tenus deux temps, comme chez toi ».
- **La playlist peut s'enregistrer dans ton compte Deezer** : le bouton « Save to Deezer » l'y écrit (Maxence ; essayé sur le compte de l'équipe).

## La pub audio

Une courte présentation, une trentaine de secondes, dite par une voix fabriquée avec **Gradium**, l'entreprise française partenaire du hackathon dont l'IA fait des voix naturelles en français. Elle présente l'un des deux artistes émergents, juste avant son titre, comme une pub à la radio, mais qui parlerait de ta musique.

Une IA écrit le texte, mais elle n'invente rien : elle ne dit que ce qu'on a mesuré et ce que Deezer sait de l'artiste. Exemple de forme (les crochets sont remplis par les vraies données) :

> « Tu aimes quand la basse descend, marche après marche ? [Artiste] aussi. Dans [titre], elle descend comme dans [ton morceau préféré]. [Artiste] a [nombre] fans sur Deezer : tu peux être parmi les premiers. »

Dans l'appli d'Eugene, cette pub prend deux formes : la petite pub après le titre d'un artiste émergent que tu aimes, et le récap de fin de playlist.

**Dans la web app, aujourd'hui** : Mo présente chaque artiste émergent juste avant son premier titre, en une dizaine de secondes, avec la voix Gradium choisie par Eugene. Pour la démo, aucune IA n'écrit le texte : il est assemblé à partir de ce qui est mesuré, par exemple « Mo dug up Larry Fleet: 2,767 fans on Deezer, just starting out. The same tempo as your song. Here is Working Man. » Un lien « Skip to the song » passe directement au titre.

**Réglé :** la clé Gradium d'Aurian est dans `prive/ia.env`. Gradium ne fabrique que 2 voix à la fois par clé : le moteur fait attendre les suivantes.

## La page de soutien

C'est la page où tu peux aider l'artiste qu'on vient de te présenter. Dans l'appli, elle s'appelle **Verynext** ; Aurian l'appelle aussi la « plateforme de rémunération ». Pour la démo, elle utilise des **données fictives**, annoncées comme telles à l'écran. Chaque objectif a sa photo (un studio, des vinyles, une scène de club, un van, un tournage, un coin d'enregistrement) : des illustrations fabriquées par IA, et c'est écrit dessous (Eugene, le 29 novembre). On pourra y voir par exemple :

- s'abonner pour soutenir l'artiste chaque mois, comme sur Patreon ;
- le suivre sur Deezer et ajouter ses titres à ses favoris ;
- découvrir ses prochains concerts ;
- voir combien de personnes le soutiennent déjà.

## Deezer Next, et comment payer les artistes (piste pour le pitch)

Ce que Deezer fait déjà, vérifié sur ses pages :

- **Deezer Next** est le programme de Deezer pour les artistes émergents, depuis 2017. Les équipes éditoriales choisissent chaque année quelques artistes et les mettent en avant : sur la page d'accueil, dans les playlists et dans Flow, sur Instagram et TikTok, avec du mentorat. Angèle, Tiakola, Pomme et PLK y sont passés. En 2025, 5 des 9 artistes choisis sont entrés dans le top 100 de Deezer ([Deezer, mars 2026](https://newsroom-deezer.com/fr/2026/03/deezer-next-2026/)). Deezer Next donne de la visibilité ; on n'a pas trouvé de paiement direct.
- **Le modèle Artist-Centric**, lancé en France fin 2023 : Deezer paie double les « artistes professionnels », ceux qui font au moins 1 000 écoutes par mois par au moins 500 personnes différentes. Il donne encore un double bonus aux titres que les fans choisissent activement, pour réduire le poids de ce que l'algorithme passe ([Deezer, septembre 2023](https://newsroom-deezer.com/fr/2023/09/universal-music-group-et-deezer-lancent-le-premier-modele-de-streaming-musical-centre-sur-lartiste-artist-centric/)).
- **Deezer Club** donne aux abonnés payants, en France et au Brésil, des places de concert, des préventes et des écoutes en avant-première, avec des artistes établis comme émergents. En 2025 : 275 concours en France, 4,9 millions de visites par mois ([Deezer, août 2026](https://newsroom-deezer.com/fr/2026/08/deezer-club-concerts-acces-vip-remix/)).

Notre piste, **à explorer au pitch et pas à présenter comme un partenariat** :

- Deezer Next choisit quelques artistes par an et les montre à tout le monde. Notre outil pourrait présenter chaque artiste émergent aux personnes qui sont dans sa veine.
- Chaque auditeur qu'on lui amène le rapproche du seuil des 500 personnes par mois qui double sa rémunération. Et s'il revient de lui-même, ses écoutes pourraient compter dans le second bonus : à vérifier avec Deezer.
- La page de soutien pourrait devenir un espace de Deezer Club pour les artistes Deezer Next.

## Ce qui existe déjà ailleurs

| Qui | Quoi | La différence avec nous |
| --- | --- | --- |
| Spotify Marquee et Showcase | une pub plein écran ou une bannière, payée par l'artiste ou son label ; Marquee demande au moins 5 000 auditeurs par mois ([CD Baby](https://diymusician.cdbaby.com/music-promotion/spotify-for-artists-campaign-kit/)) | nous, l'artiste ne paie pas, et la pub dit à l'auditeur ce qui, dans la musique, le relie à ses morceaux |
| Spotify Discovery Mode | plus de place dans les recommandations, contre 30 % des revenus de ces écoutes ; très critiqué par les artistes ([MusicTech, 2023](https://musictech.com/news/music/artists-criticise-spotify-discovery-mode-royalties/)) | nous, la mise en avant doit faire gagner plus à l'artiste, pas moins |
| Audiomack Supporters | les fans achètent des badges pour soutenir un titre, depuis décembre 2021 ([Wikipédia](https://en.wikipedia.org/wiki/Audiomack)) | le soutien direct existe ; nous, on le relie au moment où tu découvres l'artiste, et à la raison musicale |
| SoundCloud | des titres réservés aux abonnés de l'artiste, depuis mars 2026 ([Digital Music News](https://www.digitalmusicnews.com/2026/03/30/soundcloud-follower-exclusive-releases-launch/)) | un outil pour garder des fans déjà là ; nous, on en amène de nouveaux |
| Deezer Next | une sélection faite à la main, quelques artistes par an | nous, une sélection pour chaque auditeur, selon sa veine |

On n'a rien trouvé qui présente un artiste émergent par une voix qui explique le lien musical avec tes propres morceaux. « Rien trouvé » ne veut pas dire « ça n'existe pas » : ce sont des recherches du 28 novembre 2026.

## Ce qu'on a déjà prouvé

Avant le hackathon, on a mesuré si l'analyse du squelette marche sur de vrais extraits. Le détail est dans [`preparation/faisabilite.md`](preparation/faisabilite.md) et [`preparation/concept.md`](preparation/concept.md).

| Ce qu'on mesure | Résultat | Fiabilité |
| --- | --- | --- |
| Les accords | justes 96 % du temps sur les accords simples | solide |
| Le tempo | juste sur 11 morceaux sur 11, en acceptant la vitesse comptée ou la vitesse ressentie | solide |
| La basse qui descend | confirmée à l'oreille sur 5 morceaux sur 5 | solide |
| Les notes qui frottent | Someone Like You d'Adele arrive en tête de 10 morceaux, avec 16 par minute, comme le dit la recherche | tendance nette, à confirmer |
| La couleur de la gamme | juste une fois sur deux | on la présente comme une couleur, avec un niveau de confiance |
| Le type de basse | la basse qui vibre (reese) se reconnaît ; la basse de rap (808) et la basse de synthé se confondent encore | à améliorer |

Le code de ces mesures n'est pas réutilisé : le règlement demande que le code soit écrit pendant le hackathon. On reprend les méthodes et les chiffres, et on réécrit.

## Comment on le construit

```mermaid
flowchart TB
    N["Téléphone ou navigateur"] --> A["L'appli Keymotion<br/>(Expo)"]
    A -->|connexion| O["Compte Deezer de l'auditeur"]
    A -->|favoris, playlist| P["Pipe, l'API GraphQL de Deezer"]
    A --> S["Service d'analyse du squelette<br/>(Python)"]
    S --> X["Extraits de 30 secondes"]
    A --> D["Jeu de données<br/>popularité et empreintes"]
    A --> G["Gradium<br/>la voix de la pub"]
    A --> E["ElevenLabs<br/>Mo au téléphone"]
    A --> M["Page de soutien<br/>données fictives"]
```

- **L'appli est faite avec Expo** : on l'écrit une fois, et elle marche sur iPhone, sur Android et dans un navigateur. Elle est dans `app/mobile`.
- **La connexion au compte Deezer n'accepte que l'adresse `localhost:3000`.** C'est le moteur qui la fait (PKCE) : dans le navigateur, le serveur de la première web app tient cette adresse ; sur le téléphone, l'appli ouvre la page de Deezer dans une fenêtre à elle et rattrape le retour vers `localhost:3000` avant qu'il soit chargé.
- **Pipe** est la porte d'entrée de Deezer pour lire les favoris d'un auditeur et, peut-être, créer sa playlist. Les pages « User Personal library management » et « Playlist management » de la référence disent comment : à vérifier en premier.
- **Le service d'analyse** mesure le squelette des extraits : accords, temps, basse, rythme.
- **Le jeu de données** se télécharge sur la plateforme Unaite, une fois l'équipe validée par leur staff. Il ne sort jamais de nos ordinateurs.
- Ce qu'on nous fournit, et comment l'ouvrir : [`ressources-deezer.md`](ressources-deezer.md).

### Qui fait quoi (proposition à valider ensemble)

Le plan du samedi, gardé tel quel : ce qui est fait est coché dans le [README](../README.md).

| Bloc | Ce qu'il contient |
| --- | --- |
| 1. Le squelette | le moteur dans `engine/`, première version faite : accords, temps, basse, rythme, la veine, le choix des émergents ; le brancher à l'appli |
| 2. Les données | le jeu de données ; la règle « émergent » ; trouver les candidats par l'empreinte audio ; retrouver leurs titres sur Deezer |
| 3. L'appli | l'appli Expo d'Eugene : écrans, playlist, récap, Verynext ; puis la connexion Deezer, les favoris et le lecteur |
| 4. La pub et le soutien | le texte de la pub, la voix Gradium, la page de soutien, le pitch |

### Les étapes jusqu'à dimanche midi (proposition)

| Quand | Ce qui doit marcher |
| --- | --- |
| Samedi 17 h | le kit tourne, la connexion Deezer marche, on lit les favoris ; un extrait analysé de bout en bout |
| Samedi 21 h | le jeu de données est chargé ; la liste des artistes émergents ; la veine calculée sur un compte |
| Dimanche 1 h | la playlist de 5 titres, avec ses raisons |
| Dimanche 5 h | la pub audio jouée avant le titre de l'artiste |
| Dimanche 8 h | la page de soutien ; tout le parcours d'un bout à l'autre |
| Dimanche 10 h | on arrête de coder ; répétition de la démo et du pitch ; une vidéo de la démo en secours |
| Dimanche 11 h 30 | rendu dans le salon « soumissions » du Discord, au plus tard à midi |

Si on prend du retard, on coupe dans cet ordre : la création de la playlist dans le compte Deezer (on la montre dans notre appli), puis les détails du rythme, puis la page de soutien réduite à une seule carte.

## À décider ensemble

- [x] Le nom du produit : Keymotion, choisi par Aurian.
- [x] Le nom affiché par l'appli : Keymotion ; Verynext reste le nom de la page de soutien et de son onglet.
- [x] La connexion Deezer : par le moteur (PKCE), avec le retour sur `localhost:3000` (dans le navigateur, le serveur de la web app ; sur le téléphone, rattrapé par l'appli).
- [x] La règle « émergent » : moins de 50 000 fans sur Deezer (Aurian), et on vérifie quand même à la main les artistes proposés.
- [ ] Quel compte Deezer sert à la démo : celui de l'équipe, avec des favoris choisis, ou celui d'un juré.
- [x] Le texte de la pub : assemblé à partir de ce qui est mesuré, sans IA ; le récap, lui, est réécrit par un agent Claude (Eugene).

## Les règles à respecter

- **Le code s'écrit pendant le hackathon.** Librairies, API et modèles libres autorisés.
- **Rien de Deezer ne va dans le dépôt** : ni données, ni kits, ni SDK, ni identifiants. Le `.gitignore` les bloque, et les accès sont rangés dans un dossier `prive/` qui ne quitte pas l'ordinateur.
- **Après le hackathon**, on supprime tout ce que Deezer nous a fourni, puis chacun signe l'annexe de suppression.
- **Le rendu** se fait dans le salon « soumissions » du Discord avant dimanche midi. En retard, il n'est pas évalué.

## Lexique

| Mot | Ce que ça veut dire |
| --- | --- |
| Accord | plusieurs notes jouées en même temps, par exemple do, mi et sol |
| API | une porte d'entrée par laquelle un programme demande des informations à un service, ici Deezer |
| Appoggiature | une note qui frotte avec l'accord avant de glisser vers une note qui va bien ; elle donne souvent des frissons |
| Artiste émergent | un artiste qui débute, encore peu connu |
| Artist-Centric | la façon dont Deezer paie les artistes en France depuis fin 2023 |
| Basse | le son le plus grave d'un morceau |
| Caisse claire, charleston, kick | les trois sons de base de la batterie : « tchak », « tss » et « boum » |
| Connexion Deezer (PKCE) | une façon sûre de te connecter à ton compte sans donner ton mot de passe à notre appli |
| Données fictives | des chiffres inventés pour la démo, annoncés comme tels |
| Deezer Next | le programme de Deezer qui aide des artistes émergents depuis 2017 |
| Expo | un outil pour écrire une seule appli qui marche sur iPhone, sur Android et dans un navigateur |
| Empreinte (embedding) | une liste de nombres qui résume un morceau ; deux morceaux proches ont des empreintes proches |
| Extrait | les 30 secondes d'un morceau que Deezer laisse écouter librement ; c'est ce qu'on analyse |
| Gamme | les notes qu'un morceau utilise ; elle lui donne sa couleur, lumineuse ou sombre |
| Gradium | une entreprise française dont l'IA fabrique des voix naturelles ; partenaire du hackathon |
| Keymotion | le nom de notre produit |
| Mo | la taupe, mascotte de Keymotion : presque aveugle, elle n'a que ses oreilles ; elle creuse sous le style des morceaux jusqu'à leur squelette |
| Carte au trésor (Treasure map) | le parcours où tu choisis de 1 à 3 titres ; le mix : tes titres, puis 2 artistes émergents |
| Longue-vue (Spyglass) | le parcours qui part de tes favoris Deezer et ramène 5 artistes émergents, aucun que tu connais |
| Mix | la playlist que Mo te fait, une chanson par écran |
| ElevenLabs | une entreprise dont l'IA donne à Mo sa voix et sa conversation au téléphone |
| Stats | l'onglet qui montre ce que Mo a appris de ton oreille |
| Jeu de données | un grand tableau d'informations ; ici, des morceaux avec leur popularité et leurs empreintes |
| `localhost:3000` | l'adresse de l'appli quand elle tourne sur ton propre ordinateur |
| Jeu de données (SQLite) | notre base sur l'ordinateur, avec le squelette de chaque morceau analysé, interrogeable comme un tableur géant |
| Moteur | le programme qui écoute les extraits, trouve ta veine et choisit les artistes émergents (dossier `engine/`) |
| Pipe | l'API de Deezer qui répond en GraphQL, une façon de poser des questions précises |
| Récap | des écrans qui défilent comme une story, à la fin de la playlist, pour présenter les artistes |
| Rang de popularité | de 1 (le moins écouté) à 1 000 000 (le plus écouté) |
| Squelette | ce qui tient un morceau debout sous son style : ses cinq couches |
| Suite d'accords | l'ordre dans lequel les accords s'enchaînent |
| Syncope | un coup placé entre deux temps, qui donne envie de bouger |
| Tempo | la vitesse, en battements par minute |
| Verynext | le nom de la page de soutien dans l'appli |
| Veine | ce que tes morceaux préférés ont en commun dans leur squelette, plus souvent que chez tout le monde |

## Sources

Pages ouvertes le 28 novembre 2026, sauf mention contraire :

- Deezer : [Deezer Next 2026](https://newsroom-deezer.com/fr/2026/03/deezer-next-2026/), [Deezer Next 2025](https://newsroom-deezer.com/fr/2025/01/deezer-next-un-tremplin-pour-les-talents-emergents/), [Artist-Centric](https://newsroom-deezer.com/fr/2023/09/universal-music-group-et-deezer-lancent-le-premier-modele-de-streaming-musical-centre-sur-lartiste-artist-centric/), [Deezer Club](https://newsroom-deezer.com/fr/2026/08/deezer-club-concerts-acces-vip-remix/), [musique IA](https://newsroom-deezer.com/fr/2026/07/musique-ia-depasse-50-pourcent-uploads-deezer/), nombre de fans par l'[API publique](https://developers.deezer.com/api).
- Jeu de données : [plateforme Unaite](https://hackdeezer.unaite.fr/info).
- Concurrence : [CD Baby sur Marquee, Showcase et Discovery Mode](https://diymusician.cdbaby.com/music-promotion/spotify-for-artists-campaign-kit/), [MusicTech sur Discovery Mode](https://musictech.com/news/music/artists-criticise-spotify-discovery-mode-royalties/), [Wikipédia sur Audiomack](https://en.wikipedia.org/wiki/Audiomack), [Digital Music News sur SoundCloud](https://www.digitalmusicnews.com/2026/03/30/soundcloud-follower-exclusive-releases-launch/) (vu le 24 novembre).
- Ce qui existe déjà chez Deezer et ses concurrents, en détail : le [doc de contexte](https://claude.ai/artifact/Lp3ErLQGPmYRccJXam1nt3) d'Aurian (24 novembre).
