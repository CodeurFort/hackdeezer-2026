# Keymotion

**Keymotion trouve dans quelle veine tu aimes la musique, puis te fait découvrir deux artistes qui débutent dans cette veine, avec un moyen simple de les soutenir.**

Notre projet pour le hackathon Unaite × Deezer 2026. Équipe : Aurian ([CodeurFort](https://github.com/CodeurFort)), Eugene Kniazev ([kniazevgeny](https://github.com/kniazevgeny)), [vdmradj06](https://github.com/vdmradj06) et [Maxence-hzx](https://github.com/Maxence-hzx). Track 1 « GenAI, applicatif : hyper-personnalisation », chez Deezer à Paris, du samedi 28 novembre (10 h) au dimanche 29 novembre (12 h). Le jury juge un pitch de 6 minutes et la démo.

- **La démo en vidéo** : [l'enregistrement](https://drive.google.com/file/d/1tn5pt0VTk90xpoeCNjSExpwHIPRhTvRt/view?usp=drivesdk) (Google Drive).
- **Les slides du pitch** : [la v18, en PDF](https://github.com/CodeurFort/hackdeezer-2026/blob/5d45f52e707ab21297c9bb1dd347beebffae5183/presentation/Keymotion-Hackathon-Pitch.pdf).

## L'idée en une minute

Un morceau a un **squelette** : ce qui le tient debout sous son style. Il a cinq couches : la mélodie et sa gamme, l'harmonie (les accords), la basse, le rythme et le tempo. Les morceaux que tu aimes partagent souvent quelque chose dans ce squelette sans que tu le saches, par exemple une basse qui descend marche par marche. Ce point commun, c'est **ta veine**.

1. **On écoute les morceaux que tu aimes** sur ton compte Deezer.
2. **On trouve ta veine** en mesurant leur squelette.
3. **On te fait une playlist.** Sur la carte au trésor : les titres que tu as choisis (de 1 à 3), puis 2 titres d'artistes émergents dans ta veine. Avec la longue-vue : 5 titres d'artistes émergents, et aucun que tu connais déjà.
4. **Mo te présente chaque artiste émergent** juste avant son titre, avec une voix fabriquée par Gradium : qui c'est, combien de fans cet artiste a déjà, et ce que sa musique a en commun avec la tienne.
5. **Tu peux le soutenir** sur sa page de soutien (données fictives pour la démo).

**Pourquoi c'est utile.** Les artistes qui débutent sont noyés : en juin 2026, les titres fabriqués par IA ont dépassé la moitié des nouveaux morceaux envoyés chaque jour à Deezer. Chez Deezer, un artiste est payé double dès qu'il atteint 1 000 écoutes par 500 personnes différentes en un mois : chaque nouvel auditeur compte. Et Deezer a déjà un programme pour ces artistes, Deezer Next, que notre idée pourrait prolonger. Tout est expliqué, avec les sources, dans [`docs/projet.md`](docs/projet.md).

## Se brancher sur abracadabra (le serveur en ligne)

`https://abracadabra.whimbean.com`, sur le VPS d'Eugene, sert en HTTPS tout ce dont l'appli a besoin, sans faire tourner le moteur ni le serveur média sur un Mac :

| Chemin | Ce qui répond | Accès |
|---|---|---|
| `/voice`, `/bass`, `/recap` | le serveur média ([`app/server`](app/README.md)) | `?k=<EXPO_PUBLIC_API_TOKEN>`, sinon 401 |
| `/engine/…` | le moteur ([`engine/`](engine/README.md)) : `/playlist`, `/grappes`… | libre |
| `/deezer/…` | la connexion Deezer du téléphone | libre |

Dans `app/mobile/.env.local` (ignoré par Git), puis relancer Metro avec `npx expo start -c` pour qu'il relise les variables :

```sh
EXPO_PUBLIC_API_URL=https://abracadabra.whimbean.com
EXPO_PUBLIC_API_TOKEN=<le jeton partagé, à demander à Eugene>
EXPO_PUBLIC_ENGINE_URL=https://abracadabra.whimbean.com/engine
EXPO_PUBLIC_DEEZER_URL=https://abracadabra.whimbean.com/deezer
```

Pour vérifier que le serveur répond : `curl https://abracadabra.whimbean.com/engine/sante` doit renvoyer `{"ok": true, …}`. Le réglage côté serveur (Caddy, retour de connexion Deezer) est décrit dans [`engine/README.md`](engine/README.md).

## Où on en est (dimanche 29 novembre, 8 h 42)

- [x] Le nom : **Keymotion**, choisi par Aurian.
- [x] L'idée, son parcours et ses mots ([`docs/marque.md`](docs/marque.md)).
- [x] L'appli de démo, faite par Eugene ([`app/`](app/README.md)) : tout le parcours marche dans un navigateur, des morceaux choisis jusqu'au soutien ; lancée sur Android, compilée pour iOS. Elle est déployée : son adresse est à ajouter ici.
- [x] La page de soutien, en données fictives et sans paiement : Verynext, dans l'appli.
- [x] **Le moteur d'analyse** ([`engine/`](engine/README.md)) : il mesure le squelette des extraits, trouve ta veine et choisit 2 artistes émergents avec leurs raisons. Sur les 5 titres validés à l'oreille, il retrouve seul « la basse descend » à 5 sur 5.
- [x] L'analyse du squelette testée avant l'événement : accords justes 96 % du temps, tempo juste 11 fois sur 11, basse qui descend confirmée à l'oreille 5 fois sur 5.
- [x] Les accès Deezer de l'équipe ouverts : connexion, catalogue, compte Premium, SDK.
- [x] La concurrence vérifiée : Spotify fait payer les artistes pour être mis en avant ; on n'a trouvé personne qui présente un artiste par le lien musical avec tes morceaux.
- [x] La clé Gradium d'Aurian est dans `prive/ia.env` et dans `app/mobile/.env.local` (fichiers ignorés par Git) ; le moteur la lit au démarrage pour la voix de Mo, `app/server/deploy.sh` l'envoie au serveur d'Eugene.
- [ ] Demander au staff Unaite l'accès au jeu de données (popularité et empreintes audio des morceaux).
- [x] L'appli appelle le moteur (Eugene, `recommend.ts`).
- [x] Le correctif de l'appli appliqué ([`engine/brancher-l-appli.md`](engine/brancher-l-appli.md)) : raisons en anglais, une par ligne dans le lecteur, et la commande « Remix ». L'appli tire aussi 2 artistes émergents parmi les 5 plus proches (idée de Maxence) : chaque mix change sans sortir de la veine.
- [x] **Le jeu de données du squelette**, une base SQLite : chaque morceau analysé y entre avec ses informations clés. 173 morceaux et 489 artistes le 28 novembre à 17 h 06 ; le test d'écoute y range ses résultats.
- [x] « Émergent » = moins de 50 000 fans sur Deezer (choix d'Aurian). On vérifie quand même à la main les 2 artistes proposés.
- [x] Le choix se fait sur tout le squelette : chaque couche compte autant au départ, et le moteur suit les priorités de l'auditeur ([le contrat](engine/README.md#la-ressemblance-et-les-poids)).
- [x] La page du test d'écoute : `http://localhost:8787/test`, sur tout le squelette ([comment elle marche](engine/README.md#le-test-découte)).
- [x] Le tempo n'est plus divisé par 2 (repéré par un coéquipier) : le moteur compare les tempos dans les deux lectures, comptée ou à moitié ([pourquoi](docs/analyse-du-son.md#5-tempo)).
- [x] **Les priorités de l'auditeur** (l'idée de Vadim) : d'abord un écran où l'auditeur classait les couches ; depuis le 28 novembre au soir, Mo les apprend de ses gestes, sans rien lui demander ([comment](engine/README.md#les-priorités-de-lauditeur)).
- [ ] Faire passer le test d'écoute à Aurian et 3 personnes extérieures à l'équipe.
- [x] Le nom affiché par l'appli est Keymotion ; Verynext reste le nom de la page de soutien et de son onglet.
- [x] **La web app de démo** ([`app/web`](app/web/README.md)) : elle s'ouvre sur Mo, la taupe, qui mine ; puis la Treasure map (de 1 à 3 titres et ce qui compte) et la Spyglass (tes favoris Deezer, puis 5 artistes émergents et aucun titre connu).
- [x] **La voix de Mo** (Gradium, la voix choisie par Eugene) : dans la web app, Mo présente chaque artiste émergent juste avant son titre, avec ce qui est mesuré.
- [x] **Jusqu'au soutien dans la web app** : chaque artiste émergent a sa page Verynext et son soutien (mêmes objectifs, paliers et chiffres que l'appli d'Eugene ; données fictives et sans paiement, écrit à l'écran).
- [x] **L'appli d'Eugene est la base de la démo, avec ce que la web app avait de mieux** : Mo mine à l'ouverture ; l'accueil Keymotion ; la carte au trésor (le parchemin de la web app, Mo trie des gemmes pendant la fouille) et la longue-vue (Mo creuse un tunnel, un sac de gemmes sur le dos) ; de 1 à 3 titres ; les cartes gemmes des artistes émergents (raisons, Support), centrées sur ordinateur ; les polices de la marque.
- [x] **Le mix, c'est le Mix d'Eugene** (une chanson par écran, au défilement), sur téléphone comme sur ordinateur : « Dig », « Your mix » et « Create my mix » y mènent ; sa voix Gradium marche en local avec son serveur média (port 8080). En haut, **Save to Deezer** l'enregistre dans Deezer et **Edit songs** ramène à la carte pour changer ses titres.
- [x] **Mo agit** pendant l'appel : il pose sur la carte le titre qu'on lui dit, en enlève ou en échange un quand on le lui demande, creuse le mix, joue un titre ; les voix autour ne le coupent plus.
- [x] **L'appli sur les téléphones** : Android par [l'APK 1.0.1](https://expo.dev/artifacts/eas/WhX8m_XMaay63uzsIn2zzgF76UurBMc6ntgVDeTLL8A.apk) (EAS Build, projet `@aurianebgy/keymotion` ; il reçoit les mises à jour) ; iPhone par Expo Go, ouvert depuis le Mac (même Wi-Fi, aucun compte), faute de compte Apple Developer. Le téléphone affiche les écrans de la web app, avec le défilement du Mix, la barre du bas et la bannière « Your mix » d'Eugene, et **Mo à habiller** (dessiné à plat : poses, pelages, accessoires).
- [x] **Mo au téléphone** : il t'appelle (une notification), te parle en direct avec sa propre voix qui change avec son humeur (ElevenLabs), et t'envoie sur la carte ou la longue-vue ; dans le navigateur et sur le téléphone (le même appel, par une WebView ; essayé sur l'iPhone d'Aurian le 29 novembre, ses sous-titres tiennent dans l'écran).
- [x] **Stats** (l'onglet s'appelait Settings ; renommé par Eugene) : un tableau de ce que Mo a appris de l'oreille de l'auditeur (ses 100 gemmes, une couleur par couche ; ce que pèse chaque geste), sans aucune question.
- [x] **Plus d'écran de préférences** : Mo apprend ce qui compte pour l'auditeur d'après ce qu'il fait (réécoute, durée d'écoute, like, ajout à sa playlist ; quitter avant 10 s compte contre).
- [x] Les branches de Maxence (playlist écrite dans Deezer, veines des favoris, le moteur qui commence dès le premier titre : 30,8 s → 20,7 s mesurés) et d'Eugene (le mix lancé dès le choix d'un titre, appels Deezer en parallèle) sont dans `main`.
- [ ] La connexion au compte Deezer est branchée dans la web app (Spyglass, sur `localhost:3000`) et dans l'appli (Maxence : la Spyglass part désormais de là, et creuse dans tes titres likés) : à essayer avec un vrai compte.
- [ ] Prendre les candidats dans le jeu de données d'Unaite (aujourd'hui : les artistes proches selon Deezer).
- [x] Écrire la playlist dans le compte Deezer de l'auditeur : `POST /compte/playlist` (Maxence, testé sur le compte de l'équipe) ; le bouton **Save to Deezer** est dans l'appli, en haut du Mix, dans sa liste et sur la Spyglass, sur ordinateur comme sur téléphone (la connexion Deezer se fait dans l'appli, par le moteur du Mac) ; à essayer avec un vrai compte.
- [x] **La pub audio** (Eugene) : quand l'auditeur a aimé le titre d'un artiste émergent, une courte phrase dite par Gradium lui rappelle comment l'aider ; dans le récap de fin de playlist, la découverte en tête est présentée à voix haute.
- [x] **Repris de la branche `desloppify` d'Eugene** (29 novembre, ce qu'Aurian a validé) : le nom de l'onglet Stats, les titres de la carte au trésor qui restent dans le parchemin, les veines de la bannière « Your mix » qui s'allument avec la musique (là où le téléphone a le module GL : Expo Go, et l'APK à partir de la 1.0.2), un mix plus rapide (le moteur n'attend les analyses que 8 s), les photos des objectifs de Verynext (six projets de démo, des illustrations IA dites comme telles), et « Dig again » quand un mix revient sans émergent. Sa branche est fusionnée sur GitHub : le reste n'est pas repris, la raison est dans le message de la fusion.
- [ ] Le pitch et la démo, puis le rendu sur Discord avant dimanche midi.

Le détail, les étapes horaires et le partage du travail proposés sont dans [`docs/projet.md`](docs/projet.md#comment-on-le-construit).

## Les documents

| Document | Pour quoi |
| --- | --- |
| [`docs/projet.md`](docs/projet.md) | tout le projet, expliqué simplement, avec un lexique |
| [`docs/analyse-du-son.md`](docs/analyse-du-son.md) | comment le son est analysé, couche par couche, et avec quel outil |
| [`docs/ressources-deezer.md`](docs/ressources-deezer.md) | ce que Deezer et Unaite nous fournissent, et comment l'ouvrir |
| [`docs/marque.md`](docs/marque.md) | les mots du projet, à respecter partout |
| [`docs/preparation/`](docs/preparation/) | la préparation du 24 au 26 novembre : mesures, concept, architecture |
| [`REGISTRE.md`](REGISTRE.md) | le journal du travail, étape par étape |
| [`engine/README.md`](engine/README.md) | le moteur : architecture, fonctions, API, limites |
| [`app/`](app/README.md) | le code : l'application de démo (Expo), comment la lancer, et où brancher la recommandation, le récap et la page de soutien |

## Les règles qui touchent ce dépôt

- **Tout le code s'écrit pendant le hackathon.** Librairies, API et modèles libres autorisés.
- **Rien de Deezer n'entre dans le dépôt** : ni données, ni kits, ni SDK, ni identifiants. Le `.gitignore` les bloque ; les accès vont dans `prive/`, qui ne quitte pas l'ordinateur.
- **Après le hackathon**, on supprime tout ce que Deezer a fourni, puis chacun signe l'annexe de suppression.
- **Le rendu** se fait dans le salon « soumissions » du Discord avant dimanche midi. En retard, il n'est pas évalué.
- **Le dépôt peut rester public** : aucune règle ne demande qu'il soit privé (les 9 règles du Discord, la page des ressources d'Unaite, la présentation du 28 novembre). Ce qui ne doit jamais y entrer, ce sont les données, les kits et les SDK de Deezer, et les identifiants : vérifié le 29 novembre, ni dans les fichiers ni dans l'historique.
