# La web app de Keymotion

La démo du pitch, sur ordinateur. Elle s'ouvre sur Mo, la taupe, en train de miner, puis propose deux chemins :

- **Treasure map** (exploration ciblée) : tu choisis 3 titres que tu aimes et ce qui compte pour toi ; Mo creuse vers les titres qui le partagent.
- **Spyglass** (exploration large) : tu connectes ton compte Deezer ; Mo regarde tes favoris, trouve les 3 qui se ressemblent le plus, ta veine, et creuse à partir d'elle.

Les deux finissent sur « Your mix » : tes 3 titres, puis 2 artistes émergents tirés au sort parmi les 5 plus proches (l'idée de Maxence), chacun avec ses raisons et son extrait.

## Lancer

Deux terminaux, sur l'ordinateur de démo :

```bash
# 1. le moteur, avec l'identifiant de l'appli Deezer (jamais affiché, jamais dans le dépôt)
cd engine && DEEZER_CLIENT_ID="$(grep -E '^DEEZER_CLIENT_ID=' ../prive/unaite/kit.env | cut -d= -f2-)" .venv/bin/python -m keymotion.serveur

# 2. la web app, sur le port 3000 : la seule adresse que la connexion Deezer accepte
cd app/web && npm install && npm run dev
```

Puis ouvrir **http://localhost:3000**, et pas 127.0.0.1 : Deezer refuserait le retour de connexion.

Vérifications : `npx tsc -b` et `npm run build`.

## Comment c'est fait

- React, Vite et TypeScript, sans autre dépendance que les deux polices (Bricolage Grotesque, Onest), servies par l'appli elle-même.
- Le serveur de Vite fait suivre `/api/*` et `/callback` au moteur (`vite.config.ts`) : le navigateur ne parle qu'à une adresse, et ne voit aucun secret.
- `src/screens/` : l'ouverture, la croisée des chemins, la Treasure map, la Spyglass, « Your mix ».
- `src/lib/` : le moteur (`api.ts`), la navigation et ses transitions (`nav.ts`), le lecteur d'extraits (`player.ts`), ce que l'auditeur a choisi (`store.ts`), le tirage et les poids (`emerging.ts`).
- `public/mo/` : Mo, généré le 28 novembre avec Higgsfield (GPT Image 2.6 pour les poses, Seedance 2.5 pour la boucle de 5 secondes) ; chaque image garde son prompt dans le fichier `.json` voisin.
- Le mouvement : un seul moment signé (la lampe de Mo balaie le nom à l'ouverture), des transitions de vue entre les écrans, aucune boucle quand l'onglet est caché, et un chemin pour le mouvement réduit.

## Vérifié le 28 novembre (20 h 38)

- Dans un navigateur, à 1280 × 800, 390 et 360 px : l'ouverture, la croisée des chemins, la Treasure map de bout en bout avec le vrai moteur (3 titres, Rythme puis Basse, la fouille, « Your mix », un extrait joué), la Spyglass avant connexion.
- Le détecteur d'`impeccable` : aucun constat.
- **Pas encore vérifié** : la Spyglass avec un vrai compte Deezer (il faut s'y connecter), et sur un téléphone.
