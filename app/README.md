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
2. **Create my mix** opens the mix as a **full-screen feed**: one card per track, swipe up for the next one, and the card on screen is the track that plays. It starts with names you know, then emerging artists, and it has an end. The mix, likes, plays and supports survive a restart.
3. Each card shows a sharp cover, a like button and a progress bar; tap the cover to pause. An emerging artist's card adds why the track is in the mix and "Compare bass" (your pick, then this track). When browsing, one **From familiar to fresh** chapter card separates the familiar tracks from the emerging artists. It shows **your vein** when the engine found a trait shared by two or more picks. Continue with a tap or swipe; autoplay and track-list jumps go straight to the song. Mo says one short line on the chapter card and only appears once the audio advances. If the voice is unavailable, the card still works without it.
4. The pill at the bottom, **Your mix · 3 / 12**, opens the track list as a sheet. Tap a row to jump to that card. In the sheet, **Choose what we match** ranks what the new songs should share with yours (Vadim's screen), and **Remix**, under the emerging artists, takes a sentence such as "Keep this bass, try something slower"; the sheet says so when the engine could not hold an instruction. **Other artists** draws two others from the 5 the engine ranked, without asking it again.
5. Like an emerging track in the Mix to reveal **View artist goal** if you don't already back the artist. Unliking hides the link. It never interrupts playback or makes a pledge. Leaving the app pauses the song and stops any voice; tap the card to go on.
6. The last card offers **Watch the recap**, and the feed slides to it when the last track ends. Wrapped opens with the measured vein when there is one. Artist highlights reflect what you played or liked and can include Deezer facts from the agent. Only the top discovery is voiced (its text, never its title, 15 words at most). The progress bar follows the clip, and the card advances when the narration ends. Silent cards and clips that fail to start use a six-second reading timer. The voice stops when its slide is left or paused; swiping down closes the recap.
7. The **Verynext artist page**: your place among the 500 monthly listeners that double the artist's Deezer royalties, the current goal, your support and rank, top tracks, and the journey of past goals.
8. **Support** opens a sheet: any amount, monthly or once. It shows the tier it unlocks and where it puts you among the supporters.

## The server (`app/server`)

One small Node server, deployed on a single-node k3s on the team VPS by `app/server/deploy.sh`:

| Route | What it does |
|---|---|
| `GET /voice?text=` | the sentence spoken by Gradium. The Gradium key lives only here |
| `GET /bass?id=` | 8 seconds of a Deezer preview with only what is under 200 Hz, raised one octave so a phone speaker can play it |
| `POST /recap` | starts a **one-off Kubernetes job** running a headless Claude agent, and returns its result once ready (about 20 s). The server first reads a few facts about each artist from Deezer (`recap-facts.mjs`) and hands them to the agent, which rewords the recap slides with one fact each and picks an album cover per artist; its only tool is fetching from `api.deezer.com`. A reworded slide with a number that is in neither the slide nor its facts is dropped for the template |

Every result is cached on disk. Every route needs `?k=<token>`. Whatever the agent returns is checked: wrong shape, a text that is too long or an image that is not on Deezer's image host falls back to the app's own slide.

In development the app talks to `http://localhost:8080`. Point that at the deployed server with `ssh -N -L 8080:localhost:30080 ionos`, and for a phone over USB add `adb reverse tcp:8080 tcp:8080` and `adb reverse tcp:8081 tcp:8081`, then open `exp://localhost:8081`.

| File | Variable | For |
|---|---|---|
| `mobile/.env.local` (git-ignored) | `GRADIUM_API_KEY` | read by `deploy.sh`, sent to the server as a Kubernetes secret |
| same | `EXPO_PUBLIC_API_TOKEN` | the `k` token, shared by the app and the server |
| same | `EXPO_PUBLIC_API_URL` | the server's public address, for an installed build |
| same | `EXPO_PUBLIC_ENGINE_URL` | the Keymotion engine, e.g. `http://192.168.1.20:8787`. Without it a stand-in builds the mix. With it, an engine that fails shows its error and **Try again**: the stand-in never takes over silently, since its reasons are not measurements |

The agent's Claude token is the one Happy Agent already has on the VPS; `deploy.sh` copies it into a Kubernetes secret there.

For installed demo builds, set `EXPO_PUBLIC_API_URL=https://abracadabra.whimbean.com` when bundling. Cloudflare and Caddy route this hostname to the same VPS backend. The old `sslip.io` hostname still works where it isn't blocked, but the venue network blocks it as dynamic DNS.

## Where each team task plugs in

| Task | File | Today | To do |
|---|---|---|---|
| 1-2. Analysis and recommendation | `mobile/src/lib/recommend.ts` | Calls the engine's `POST /playlist` when `EXPO_PUBLIC_ENGINE_URL` is set: English `raisons` (one per line in the player), the listener's priorities, the Remix sentence, and a pool of 5 emerging artists of which 2 are drawn, kept closest first (`lib/emerging.ts`, Maxence's idea). Otherwise a stand-in: related artists, most fans first, then fewest | Played in a browser against the running engine on 28 November. For a pitch where the same two artists must come up, set `EMERGING_POOL` to 2 |
| 3. Wrapped | `mobile/src/lib/recap.ts`, `signals.ts`, `voice.ts` | Opens with the measured vein when available; one discovery gets a Gradium voice synced to the card | Tune from a demo rehearsal |
| 4. Verynext | `mobile/src/lib/verynext.ts`, `src/app/artist/[id].tsx`, `src/app/support.tsx` | Goals, journey, listener counts and other supporters are made up from the artist id, and labelled as such. No payment | A backend for profiles and pledges |

Not built: signing in with a Deezer account, and full-track playback through the Deezer SDK (previews are 30 seconds).

## Layout of `mobile/src`

- `app/` screens (Expo Router): `(tabs)/` holds Music, Search and Verynext; `mix` (the feed), `playlist` (its track list, a sheet), `player`, `recap`, `artist/[id]` and `support` open on top.
- `components/` track row, mini player, picks bar, buttons and text.
- `lib/` Deezer client, the seams above, `voice.ts` (one server clip at a time; the text stays visible if Gradium is unavailable) and `store.tsx` (picks, mix, likes, plays, supports, audio player; saved on the device).
