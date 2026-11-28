# app

The demo app: a Deezer-like player that builds a mix from songs you pick, then leads to **Deezer Verynext**, a Patreon-like place to back the emerging artists you just heard.

- `mobile/` is the Expo (React Native) app. iOS and Android are the target; it also runs in a browser.
- `packages/` is for shared code, empty for now.

## Run it

```bash
cd app/mobile
npm install
npx expo start        # then press i (iOS simulator), a (Android) or w (web), or scan the QR code with Expo Go
```

Checks: `npm run typecheck`, `npm run lint`, `npm test`.

No keys are needed to run it. Search, charts, artists and 30-second previews come from the public Deezer API (`api.deezer.com`). Nothing from Deezer is stored in the repository.

## The demo flow

1. **Music** or **Search** tab: tap `+` on at least 3 songs.
2. **Create my mix** opens the playlist: names you know, then emerging artists. The mix, likes, plays and supports survive a restart.
3. Tap the bar at the bottom to open the **full player**: cover, seek bar, previous / next, like, why the track is in the mix, and for an emerging artist a support block under it.
4. Like an emerging artist's track and let it play to the end: a **spoken promo** follows it (Gradium voice). The first 3 explain what Verynext is; later ones are one line. Nothing is said for tracks you did not like or artists you already back.
5. **Watch the recap** at the end of the playlist: slides about what you actually did. Played and liked comes first; a track you never played is never mentioned.
6. The **Verynext artist page**: your place among the 500 monthly listeners that double the artist's Deezer royalties, the current goal, your support and rank, top tracks, and the journey of past goals.
7. **Support** opens a sheet: any amount, monthly or once. It shows the tier it unlocks and where it puts you among the supporters.

## Setup beyond `npm install`

| File | Variable | For |
|---|---|---|
| `mobile/.env.local` (git-ignored) | `GRADIUM_API_KEY` | the spoken promo. Without it the phone's own voice is used after 8 seconds |
| same | `GRADIUM_VOICE_ID` | optional, another Gradium voice |
| same | `EXPO_PUBLIC_ENGINE_URL` | the Keymotion engine, e.g. `http://192.168.1.20:8787`. Without it a stand-in builds the mix |
| same | `EXPO_PUBLIC_API_URL` | where `/voice` lives for an installed build. In development it is the Expo dev server |

The Gradium key stays on the server: the app calls its own `/voice` route (`mobile/src/app/voice+api.ts`), which calls Gradium. On a phone over USB, `adb reverse tcp:8081 tcp:8081` then open `exp://localhost:8081`, so the venue Wi-Fi does not matter.

## Where each team task plugs in

| Task | File | Today | To do |
|---|---|---|---|
| 1-2. Analysis and recommendation | `mobile/src/lib/recommend.ts` | Calls the engine's `POST /playlist` when `EXPO_PUBLIC_ENGINE_URL` is set, and shows each track's `raisons`. Otherwise a stand-in: related artists, most fans first, then fewest | Not tried against the running engine yet. The engine returns 5 tracks; the app shows however many it gets |
| 3. Promo and recap | `mobile/src/lib/promo.ts`, `recap.ts`, `signals.ts` | Fixed sentences chosen by rules (played, liked, backed), voiced by Gradium | An agent that writes the sentences and makes the slide visuals; the fixed sentences stay as the fallback |
| 4. Verynext | `mobile/src/lib/verynext.ts`, `src/app/artist/[id].tsx`, `src/app/support.tsx` | Goals, journey, listener counts and other supporters are made up from the artist id, and labelled as such. No payment | A backend for profiles and pledges |

Not built: signing in with a Deezer account, and full-track playback through the Deezer SDK (previews are 30 seconds).

## Layout of `mobile/src`

- `app/` screens (Expo Router): `(tabs)/` holds Music, Search and Verynext; `playlist`, `recap`, `artist/[id]` and `support` open on top.
- `components/` track row, mini player, picks bar, buttons and text.
- `lib/` Deezer client, the seams above, `voice.ts` (Gradium, with the phone voice as fallback) and `store.tsx` (picks, mix, likes, plays, supports, audio player; saved on the device).
