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
2. **Create my mix** opens the playlist: names you know, then emerging artists. The mix, likes, plays and supports survive a restart. **Choose what we match** ranks what the new songs should share with yours (Vadim's screen); **Remix**, under the emerging artists, takes a sentence such as "Keep this bass, try something slower".
3. Tap the bar at the bottom to open the **full player**: cover, seek bar, previous / next, like, why the track is in the mix, and for an emerging artist "Compare the bass lines" (your pick, then this track) and a support block.
4. Like an emerging artist's track and let it end, or skip it after 10 seconds: a **spoken promo** follows it (Gradium voice). The first 3 explain what Verynext is; later ones are one line, rotating four angles (the link, the goal, the 500 listeners, the other supporters). Nothing is said for tracks you did not like or artists you already back.
5. **Watch the recap** at the end of the playlist: slides about what you actually did, reworded by the agent when its result is in, with the last slide spoken. Played and liked comes first; a track you never played is never mentioned.
6. The **Verynext artist page**: your place among the 500 monthly listeners that double the artist's Deezer royalties, the current goal, your support and rank, top tracks, and the journey of past goals.
7. **Support** opens a sheet: any amount, monthly or once. It shows the tier it unlocks and where it puts you among the supporters.

## The server (`app/server`)

One small Node server, deployed on a single-node k3s on the team VPS by `app/server/deploy.sh`:

| Route | What it does |
|---|---|
| `GET /voice?text=` | the sentence spoken by Gradium. The Gradium key lives only here |
| `GET /bass?id=` | 8 seconds of a Deezer preview with only what is under 200 Hz, raised one octave so a phone speaker can play it |
| `POST /recap` | starts a **one-off Kubernetes job** running a headless Claude agent, and returns its result once ready (about 20 s). The agent rewords the recap slides and picks an album cover per artist; its only tool is fetching from `api.deezer.com` |

Every result is cached on disk. Every route needs `?k=<token>`. Whatever the agent returns is checked: wrong shape, a text that is too long or an image that is not on Deezer's image host falls back to the app's own slide.

In development the app talks to `http://localhost:8080`. Point that at the deployed server with `ssh -N -L 8080:localhost:30080 ionos`, and for a phone over USB add `adb reverse tcp:8080 tcp:8080` and `adb reverse tcp:8081 tcp:8081`, then open `exp://localhost:8081`.

| File | Variable | For |
|---|---|---|
| `mobile/.env.local` (git-ignored) | `GRADIUM_API_KEY` | read by `deploy.sh`, sent to the server as a Kubernetes secret |
| same | `EXPO_PUBLIC_API_TOKEN` | the `k` token, shared by the app and the server |
| same | `EXPO_PUBLIC_API_URL` | the server's public address, for an installed build |
| same | `EXPO_PUBLIC_ENGINE_URL` | the Keymotion engine, e.g. `http://192.168.1.20:8787`. Without it a stand-in builds the mix |

The agent's Claude token is the one Happy Agent already has on the VPS; `deploy.sh` copies it into a Kubernetes secret there.

**Known problem:** the public address, `https://keymotion.217-160-192-151.sslip.io`, is blocked on the Deezer venue network (category "Dynamic DNS"). It works from elsewhere. An installed build used at the venue needs a real domain pointing at the VPS, or mobile data.

## Where each team task plugs in

| Task | File | Today | To do |
|---|---|---|---|
| 1-2. Analysis and recommendation | `mobile/src/lib/recommend.ts` | Calls the engine's `POST /playlist` when `EXPO_PUBLIC_ENGINE_URL` is set: English `raisons` (one per line in the player), the listener's priorities, the Remix sentence, and a pool of 5 emerging artists of which 2 are drawn, kept closest first (`lib/emerging.ts`, Maxence's idea). Otherwise a stand-in: related artists, most fans first, then fewest | Played in a browser against the running engine on 28 November. For a pitch where the same two artists must come up, set `EMERGING_POOL` to 2 |
| 3. Promo and recap | `mobile/src/lib/promo.ts`, `recap.ts`, `signals.ts` | Rules decide what is said (played, liked, backed). The recap is reworded by the agent job; the promo sentences are still fixed | Let the agent write the promos too |
| 4. Verynext | `mobile/src/lib/verynext.ts`, `src/app/artist/[id].tsx`, `src/app/support.tsx` | Goals, journey, listener counts and other supporters are made up from the artist id, and labelled as such. No payment | A backend for profiles and pledges |

Not built: signing in with a Deezer account, and full-track playback through the Deezer SDK (previews are 30 seconds).

## Layout of `mobile/src`

- `app/` screens (Expo Router): `(tabs)/` holds Music, Search and Verynext; `playlist`, `recap`, `artist/[id]` and `support` open on top.
- `components/` track row, mini player, picks bar, buttons and text.
- `lib/` Deezer client, the seams above, `voice.ts` (clips from the server, with the phone voice as fallback) and `store.tsx` (picks, mix, likes, plays, supports, audio player; saved on the device).
