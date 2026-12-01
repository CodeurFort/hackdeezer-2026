# La web app de Keymotion

La première démo, sur ordinateur (28 novembre au soir). Depuis le 28 novembre à 23 h 20, la démo du pitch est l'appli Expo ([`app/mobile`](../README.md)), qui a repris ce que celle-ci avait de mieux ; cette web app sert encore à la connexion Deezer dans le navigateur, puisque son serveur tient l'adresse `localhost:3000`. Elle s'ouvre sur Mo, la taupe, en train de miner, puis propose deux chemins :

- **Treasure map** (exploration ciblée) : tu choisis de 1 à 3 titres que tu aimes et ce qui compte pour toi ; Mo creuse vers les titres qui le partagent. Elle finit sur « Your mix » : tes titres, puis 2 artistes émergents tirés au sort parmi les 5 plus proches (l'idée de Maxence).
- **Spyglass** (exploration large) : tu connectes ton compte Deezer ; Mo regarde tes favoris, trouve les 3 qui se ressemblent le plus, ta veine, et creuse à partir d'elle. Elle vise large et finit sur « What Mo found » : 5 artistes émergents tirés parmi les 10 plus proches, et aucun titre que tu connais déjà.

Chaque artiste émergent arrive avec ses raisons et son extrait. Au premier « play », **Mo le présente** avec la voix Gradium choisie par Eugene (« Mo is introducing … », avec « Skip to the song »), puis l'extrait suit. « Support » ouvre sa page **Verynext** et va jusqu'au soutien, comme dans l'appli d'Eugene (mêmes objectifs, paliers et chiffres ; données fictives et sans paiement, écrit à l'écran).

## Lancer

Deux terminaux, sur l'ordinateur de démo :

```bash
# 1. le moteur, avec l'identifiant de l'appli Deezer et la clé Gradium (jamais affichés, jamais dans le dépôt)
cd engine && export DEEZER_CLIENT_ID="$(grep -E '^DEEZER_CLIENT_ID=' ../prive/unaite/kit.env | cut -d= -f2-)" \
  GRADIUM_API_KEY="$(grep -E '^GRADIUM_API_KEY=' ../prive/ia.env | cut -d= -f2-)" && .venv/bin/python -m keymotion.serveur

# 2. la web app, sur le port 3000 : la seule adresse que la connexion Deezer accepte
cd app/web && npm install && npm run dev
```

Puis ouvrir **http://localhost:3000**, et pas 127.0.0.1 : Deezer refuserait le retour de connexion. Sans `GRADIUM_API_KEY`, l'app passe directement aux titres, sans la voix de Mo.

Vérifications : `npm run build` (il lance `tsc -b`) et `npm run lint`.

## Comment c'est fait

- React, Vite et TypeScript, sans autre dépendance que les deux polices (Bricolage Grotesque, Onest), servies par l'appli elle-même.
- Le serveur de Vite fait suivre `/api/*` et `/callback` au moteur (`vite.config.ts`) : le navigateur ne parle qu'à une adresse, et ne voit aucun secret (la clé Gradium reste dans le moteur).
- `src/screens/` : l'ouverture, la croisée des chemins, la Treasure map, la Spyglass, le mix, la page Verynext d'un artiste (`/artist/<id>`) et son soutien (`/artist/<id>/support`).
- `src/lib/` : le moteur (`api.ts`), la navigation et ses transitions (`nav.ts`), le lecteur d'extraits et la voix de Mo (`player.ts`, `intro.ts`), ce que l'auditeur a choisi et soutient (`store.ts`), le tirage et les poids (`emerging.ts`), Verynext repris d'Eugene (`verynext.ts`), la fiche d'un artiste (`useArtist.ts`).
- `public/mo/` : Mo, généré le 28 novembre avec Higgsfield (GPT Image 2.6 pour les poses, Seedance 2.5 pour la boucle de 5 secondes) ; chaque image garde son prompt dans le fichier `.json` voisin.
- Le mouvement : un seul moment signé (la lampe de Mo balaie le nom à l'ouverture), des transitions de vue entre les écrans, aucune boucle quand l'onglet est caché, et un chemin pour le mouvement réduit.

## Vérifié le 28 novembre (21 h 30)

- Dans un navigateur, à 1280 × 800, 390 et 360 px, avec le vrai moteur : la carte vide, à 1 et à 2 titres ; « Mo is digging under your song » ; le mix d'un seul titre (Lainey Wilson, « Phone, Keys, Wallet » : Larry Fleet et Lauren Alaina, raisons au singulier) ; la Spyglass large (5 artistes, aucun titre connu, noms sans doublon) ; la page Verynext de Larry Fleet ; le soutien jusqu'au don (15 € par mois enregistrés, « You are listener n° 463 of 500 », paliers cochés) et le don unique de 25 €.
- La voix de Mo de bout en bout : Mo présente Larry Fleet, puis l'extrait Deezer démarre seul ; « Skip to the song » passe au titre en 1,6 s.
- `npm run build` et `npm run lint` propres (un seul avertissement, antérieur, dans la recherche de la Treasure map).
- **Pas encore vérifié** : la Spyglass avec un vrai compte Deezer (il faut s'y connecter), et sur un vrai téléphone.

## Les pièges qui ont déjà mordu

- `npx tsc --noEmit -p .` ne vérifie rien ici : `tsconfig.json` ne fait que renvoyer vers `tsconfig.app.json`. Il a laissé passer une vraie erreur de type ; `npm run build` (donc `tsc -b`) l'a trouvée.
- Une capture prise juste après un clic qui change d'écran saisit la transition de vue, pas l'écran : attendre la fin, ou retenir la réponse du moteur pour photographier l'attente.
- Gradium ne fabrique que 2 voix à la fois par clé : préparer 5 voix d'un coup en faisait échouer 3. Le moteur les fait maintenant attendre leur tour.
