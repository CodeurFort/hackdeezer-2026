# Brancher l'appli sur le moteur

Pour Eugene. Refait et vérifié le 28 novembre à 16 h 50 sur le code de `17d52de` (la version précédente ne s'appliquait plus après le changement de `playlist.tsx`) : le typage passe, le lint passe, les 8 tests passent, et l'appel exact de l'appli a été joué contre le vrai moteur.

## Ce qui est déjà fait

Eugene a déjà branché l'essentiel :
- `recommend.ts` appelle `POST /playlist` dès que `EXPO_PUBLIC_ENGINE_URL` est renseignée, et garde son bouche-trou si le moteur ne répond pas ;
- le type `Track` porte `raisons`, et le lecteur les affiche.

## Ce que le correctif ajoute

1. **Les raisons en anglais**, comme le reste de l'appli : `langue: 'en'` dans la requête. Sans ça, l'écran afficherait « La basse descend marche par marche… ».
2. **La commande** : `recommend(seeds, command)` envoie une phrase au moteur (par exemple « Keep this bass, try something slower »).
3. **Un champ « Tell Keymotion what to change » et un bouton « Remix »** sous les artistes émergents de la playlist. Ils refont le mix autour de la phrase, avec les couleurs du thème (`backgroundElement`, `text`, `textSecondary`) et la forme des boutons.

## L'appliquer

Depuis la racine du dépôt :

```bash
git apply engine/brancher-l-appli.patch
cd app/mobile && npm run typecheck && npm run lint && npm test
```

Ou à la main, c'est le même contenu :

```diff
diff --git a/app/mobile/src/app/playlist.tsx b/app/mobile/src/app/playlist.tsx
index 3c3b01e..17c84e6 100644
--- a/app/mobile/src/app/playlist.tsx
+++ b/app/mobile/src/app/playlist.tsx
@@ -1,7 +1,7 @@
 import { Image } from 'expo-image';
 import { router } from 'expo-router';
-import { useEffect } from 'react';
-import { ScrollView, StyleSheet, View } from 'react-native';
+import { useEffect, useState } from 'react';
+import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
 
 import { MiniPlayer } from '@/components/mini-player';
 import { Status } from '@/components/status';
@@ -10,6 +10,7 @@ import { TrackRow } from '@/components/track-row';
 import { Button, T } from '@/components/ui';
 import { Spacing } from '@/constants/theme';
 import { useAsync } from '@/hooks/use-async';
+import { useTheme } from '@/hooks/use-theme';
 import type { Track } from '@/lib/deezer';
 import { agentRecap, buildRecap } from '@/lib/recap';
 import { recommend } from '@/lib/recommend';
@@ -29,6 +30,21 @@ export default function Playlist() {
     setPlaylist({ seeds: picks, tracks });
   });
 
+  const theme = useTheme();
+  const [command, setCommand] = useState('');
+  const [remixing, setRemixing] = useState(false);
+  // The listener says what to change; the engine keeps the vein and reshapes the mix (needs EXPO_PUBLIC_ENGINE_URL).
+  const remix = async () => {
+    if (!command.trim() || !playlist || remixing) return;
+    setRemixing(true);
+    try {
+      const next = await recommend(playlist.seeds, command.trim());
+      if (next.length > 0) setPlaylist({ seeds: playlist.seeds, tracks: next });
+    } finally {
+      setRemixing(false);
+    }
+  };
+
   const tracks = stale ? [] : (playlist?.tracks ?? []);
   // The recap agent takes about 20 s, so it is started here, ahead of the recap being opened: once the listener has
   // played or liked an emerging track, and once that has stopped changing for a few seconds (each change is a new job).
@@ -102,6 +118,22 @@ export default function Playlist() {
             </T>
             {emerging.map(row)}
 
+            <View style={styles.remix}>
+              <T type="small" color="textSecondary">
+                Tell Keymotion what to change
+              </T>
+              <TextInput
+                value={command}
+                onChangeText={setCommand}
+                onSubmitEditing={remix}
+                placeholder="Keep this bass, try something slower"
+                placeholderTextColor={theme.textSecondary}
+                returnKeyType="go"
+                style={[styles.input, { backgroundColor: theme.backgroundElement, color: theme.text }]}
+              />
+              <Button label={remixing ? 'Remixing…' : 'Remix'} onPress={remix} disabled={remixing || !command.trim()} />
+            </View>
+
             <View style={styles.footer}>
               <T type="small" color="textSecondary" style={{ textAlign: 'center' }}>
                 {emerging.length} emerging artists in this mix. See who they are.
@@ -124,4 +156,6 @@ const styles = StyleSheet.create({
   badge: { fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },
   promo: { marginHorizontal: Spacing.three, marginBottom: Spacing.two },
   footer: { padding: Spacing.four, gap: Spacing.three },
+  remix: { paddingHorizontal: Spacing.three, paddingTop: Spacing.four, gap: Spacing.two },
+  input: { minHeight: 50, borderRadius: 25, paddingHorizontal: Spacing.four, fontSize: 16 },
 });
diff --git a/app/mobile/src/lib/recommend.ts b/app/mobile/src/lib/recommend.ts
index 2f0d527..f0686a0 100644
--- a/app/mobile/src/lib/recommend.ts
+++ b/app/mobile/src/lib/recommend.ts
@@ -5,10 +5,13 @@ import { pickMix } from './mix';
 const ENGINE = process.env.EXPO_PUBLIC_ENGINE_URL;
 
 /** Seeds in, ordered playlist out: known artists first, then emerging ones flagged `emerging`, each with its `raisons`. */
-export async function recommend(seeds: Track[]): Promise<Track[]> {
+export async function recommend(seeds: Track[], command?: string): Promise<Track[]> {
   if (ENGINE) {
     try {
-      const res = await fetch(`${ENGINE}/playlist`, { method: 'POST', body: JSON.stringify({ seeds: seeds.map((t) => t.id) }) });
+      // English reasons for the English app; `command` ("Keep this bass, try something slower") reshapes the mix.
+      // No Content-Type header: a plain POST skips the CORS preflight.
+      const body = JSON.stringify({ seeds: seeds.map((t) => t.id), langue: 'en', ...(command ? { commande: command } : {}) });
+      const res = await fetch(`${ENGINE}/playlist`, { method: 'POST', body });
       const { tracks } = await res.json();
       if (res.ok && Array.isArray(tracks) && tracks.length > 0) return tracks;
     } catch {
```

## Le configurer

1. Sur le Mac qui fait tourner le moteur, lancer `python -m keymotion.serveur` (voir [`README.md`](README.md#lancer)), puis noter son adresse avec `ipconfig getifaddr en0`.
2. Dans `app/mobile/.env.local` (ignoré par Git) : `EXPO_PUBLIC_ENGINE_URL=http://<adresse du Mac>:8787`.
3. Relancer Expo en vidant son cache, pour qu'il relise la variable : `npx expo start -c`.
4. **Contrôle depuis le téléphone** : ouvrir `http://<adresse du Mac>:8787/sante` dans son navigateur. Il doit afficher `{"ok": true, …, "emergent_max": 50000}`. Si la page ne charge pas, le Wi-Fi invité isole sans doute les appareils entre eux : passer par le partage de connexion d'un téléphone, ou lancer la version web sur le Mac du moteur.

## Ce qu'on a vu en jouant l'appel de l'appli contre le moteur

Requête identique à celle de l'appli (POST sans `Content-Type`, en-tête `Origin`), avec les 5 titres validés à l'oreille :

- **HTTP 200, CORS ouvert, 5 titres** : 3 connus, puis 2 émergents (1D1R « Balade », Lori McKenna « People Get Old »). Chaque titre a son extrait, sa pochette et sa photo.
- **Les raisons, en anglais** : « The bass walks down step by step, like in “LES DIAMANTS DE BOKASSA” ».
- **« Keep this bass, try something slower »** : les deux réglages sont tenus, et Dylan Gossett « Coal » remplace 1D1R.
- **Une langue inconnue** est refusée avec une erreur 400.

## Bon à savoir pour la démo

- **Le premier mix d'une sélection prend environ une minute** : le moteur analyse une vingtaine d'extraits. Les suivants prennent quelques secondes. Avant le pitch, faire tourner une fois les choix de la démo.
- **Le moteur suit la règle 3 + 2.** Les 3 titres connus sont des choix de l'auditeur, les 2 émergents ont moins de 50 000 fans sur Deezer.
- **Chaque titre renvoyé porte `score` et `similarites`** (une note de 0 à 1 par couche). Quand la pondération de l'équipe sera prête, l'appli pourra envoyer `"poids": {"basse": 2.5}` dans la même requête : voir [`README.md`](README.md#la-ressemblance-et-les-poids).
- **Si le moteur ne répond pas**, l'appli retombe sur le bouche-trou d'Eugene : la démo continue, mais sans vraies raisons musicales.
