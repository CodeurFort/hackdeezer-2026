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

## The phone and the browser: one app

Since 29 November (5 h 30) the phone shows the browser's screens, from the same files: Eugene's two copies of each screen (`*.web.tsx` beside `*.tsx`) are merged into one, and from his app the **Mix** feed (`app/mix.tsx`, one song per screen) is what stays. What differs by platform is split on purpose, each file saying why (Aurian's choices on the iPhone, 29 November):

- **The bottom of the screen is Eugene's on a phone**: his native tab bar (`components/app-tabs.tsx`; the browser's bar is `app-tabs.web.tsx`) and his glass picks bar floating over the list (`picks-bar.tsx`; under the list in the browser, `picks-bar.web.tsx`).
- **The home's top** (`components/home-top.tsx` / `.web.tsx`): on a phone, Eugene's **Your mix** banner in front, in the flow gradient, saying exactly what the mix holds ("Your 2 songs, then 2 artists just starting out."), with Mo in its corner, dressed as the listener chose: a tap on Mo opens **Dress Mo**, a tap on the banner opens the mix (two buttons side by side, not one inside the other). **Talk to Mo** is a violet pill in the title bar, in reach as the home scrolls. In the browser, the web app's opening (Mo mining in 3D) and Talk to Mo under it.
- **Mo drawn flat on a phone**: in the app's screens (the paths' empty states, the digs, the Mix's chapter card) Mo is the mole to dress, a flat drawing (`components/mascot.tsx`), because a 3D loop while a streaming app scrolls is too much; the 3D stays for the opening, the call and the browser (`components/mo.tsx` maps the scenes).
- Mo's live line (`components/mo-voice.web.tsx` in the browser, `mo-voice.tsx` on a phone, below), the iOS search bar in the header, and the fonts (a phone waits the fraction of a second the brand's faces take to load from the app's files).

**Dress Mo** (`app/mascot.tsx`, Eugene's wardrobe, drawn as Mo on 29 November): four poses (Telescope, Sorting, Tunnel, Map), three coats (Classic, Night, Gold) and an accessory per slot (Top hat or Crown, Glasses or Shades, Scarf), saved with the listener's data; the pose chosen is the one Mo stands in on the banner. How the drawings were made, and where each accessory sits on each pose: `assets/mascot/PROVENANCE.md`, `lib/mascot.ts`.

**Keymotion, drawn** (`components/keymotion-word.tsx`): the word in the app's own face, Bricolage Grotesque ExtraBold (the letters' outlines come from the font file itself), with two details (Aurian, 29 November): the t keeps its shape as a letter, its bar a pickaxe's curved blade, and the dot of the i is a cut gem in the crystal gradient (a whole pickaxe striking the gem was tried, then set aside: "the t from before was better, more pro"). One drawing, the same on every screen, phone and browser; it opens the home (no bar above the home any more: the name scrolls away with the page, with Talk to Mo beside it on a phone) and the opening. `scripts/keymotion-word.py` makes its shapes again (`python3 scripts/keymotion-word.py`, fontTools).

**The two paths show their tool**, a treasure map and a spyglass on white, in Mo's drawing style (`assets/paths/`): Mo is already on the home, twice would be too much. The Spyglass's door shows the spyglass too.

**Mo calls once he has let you look around**: not before 45 s into the visit, on the home, never while music plays, once per visit, and not at all once you have called him yourself (`lib/mo-call.ts`, `sinceStart`).

**On a phone, the Treasure map and the Spyglass work with what a phone has**: the Treasure map puts the search first and the map under it, the keyboard no longer opens on arrival, the words above the field step aside while typing, the results scroll above the keyboard and **Dig** stays in reach under the field. The Spyglass, where Deezer's login cannot be reached (a phone, until its HTTPS address is set), says "Look through the songs you love", digs from what was liked or picked in the app, and otherwise offers the Treasure map; it no longer shows a **Connect Deezer** that did nothing.

**Save to Deezer on a phone, over the Wi-Fi** (29 November): without the HTTPS address, the phone talks to the engine on the Mac and logs in to Deezer in a web view of its own (`app/deezer-login.tsx`): Deezer's page, then its way back to `http://localhost:3000/callback` (the address the team's Deezer app knows) is caught and never loaded, and its code goes to the engine (`GET /compte/connexion-appli`, then `POST /compte/rappel-appli`), which keeps the login under a session the phone then sends; `lib/deezer-return.ts` reads the way back (tested). Save to Deezer and the Spyglass's **Connect Deezer** then work on the phone as in the browser. With the HTTPS address set, the native account endpoint below is used instead. Register `https://abracadabra.whimbean.com/deezer/callback` with Deezer, set `DEEZER_MOBILE_REDIRECT_URI` to that exact URL on the engine, and route the paths in `engine/deploy/deezer-account.caddy` to the same engine. Bundle the app with `EXPO_PUBLIC_DEEZER_URL=https://abracadabra.whimbean.com/deezer`. Browser development keeps its localhost callback.

## The browser demo flow

The app opens on **Mo**, the mole, mining (about 2.5 s, a tap skips it; once per launch, and on the web once per tab session, not on every reload). The home, titled **Keymotion**, says what it does with Mo at work, and offers his two ways of digging, as in the web app:

- **Treasure map** (Mo holds his map): pick **1 to 3** songs you love on the parchment map, ported from the web app: search on one side, the covers land on the map's crosses on the other, and the dashed trail runs from the last one to the treasure. One is enough. While the engine builds the mix, Mo **sorts gems**: from a heap of every colour, a small pile of one colour, yours. The mix: your songs, then 2 emerging artists drawn from the 5 closest.
- **Spyglass** (Mo looks through his spyglass): it starts from your **Deezer likes**. The screen opens on Mo at his spyglass and **Connect Deezer**; once connected, Mo reads the songs you liked there, finds your vein and digs wide, saying what he is doing step by step. Without Deezer, he digs from what you did in the app only if you ask, and the screen names those songs ("1 picked on the map, 1 liked"); there he groups them into veins (Maxence's `POST /grappes`), draws one, and digs wide; meanwhile he **digs a tunnel**, a sack of gems on his back, in front of him gems of different colours and the same cut: different styles, the same skeleton. 5 emerging artists drawn from the 10 closest, and no song you already know. The local browser login opens a popup via the Vite server using `http://localhost:3000/callback`. On a large screen the closest discovery leads, and the four others follow two by two.

Each emerging artist, in both paths, is a **gem card** ported from the web app (`src/components/gem-card.tsx`): the crystal gradient as a cut edge (it belongs to emerging artists only), the "Emerging artist" tag on the cover, play on the cover with the preview's progress, the fans, Mo's reasons with gem bullets, **Support** at the foot of the card (it opens the artist's Verynext page) and the like beside it, since a like is what teaches Mo. Two cards side by side where both fit, one per row on a phone; the cards rise into place one after another, once. The mix and Spyglass screens are centred at the web app's width (1180 px) on a computer, with their title in large type.

**Eugene's Mix, in the browser too.** **Dig** on the treasure map, **Create my mix**, **Your mix** on the home and **Play** in the mix's list all open it (`app/mix.tsx`): the mix as a feed, one song per screen, each playing as it comes into view, a chapter card between the names you know and the discoveries, Mo saying his line there in the Gradium voice. On a computer the page is one 640 px column (the cover and its words together) and the hints say scroll, not swipe; the mouse wheel moves one song at a time. Its top bar holds the mix's own actions: **Save to Deezer** (below) and **Edit songs**, which goes back to the treasure map with the songs the mix is dug from (× takes one off, the search adds one, **Dig** makes the new mix); on a 360 px phone it says **Edit**, so the three buttons never touch. The list (the bottom pill) has both too.

**Mo calls.** A moment after the opening, once per visit, Mo rings like an incoming call ("Mo is calling", `components/mo-calling.tsx`; it stops ringing after 25 s), and **Talk to Mo** on the home calls him back. Answered, it is a live voice conversation (ElevenLabs Agents, `components/mo-call.web.tsx`): his face cross-fades between talking and listening (two loops of the same framing), a ring breathes with whoever is speaking, his light takes the colour of his mood, and captions show what he says. His voice is his own (designed for him) and changes with his mood: Eleven v3 Conversational in expressive mode reads the tags he speaks with ([excited], [curious], [whispers]…), and the app reads them back to colour his light (`lib/mo-talk.ts`). He knows the app's canon (a knowledge base, RAG) and what the app has seen of you (picks, likes, what he learned of your ear, Deezer), and he **acts** instead of only talking: name a song and he puts it on your treasure map himself (`add_song`, the song found on Deezer, no karaoke or backing versions), say "dig" or "do it" and he digs the mix and opens it (`start_mix`), ask to hear a song and he plays it (`play_song`), or he opens the Spyglass (`open_path`); you never retype what you said. He also changes the map: when it is full he asks which song to take off, and your answer swaps the two in one action (`add_song` with `replace`), and "take off God's Plan" (or "the second one", "the last one") takes one off (`remove_song`; the song is found by its title, its artist or its place, `matchPick` in `lib/mo-talk.ts`). He never says a song is on or off the map before the app has answered that it is done. Other people's voices no longer cut him off (interruptions are off, his greeting is protected), what you say while he talks is heard once he has finished, and words not meant for him get a short "Were you talking to me?". The microphone can be muted and Mo can be typed to. The ElevenLabs key stays in the engine (`GET /mo/appel` hands out a signed address for one call). **On a phone too, the same call**: Expo Go cannot load ElevenLabs' native SDK (it needs native code, and an iPhone without an Apple Developer account cannot install a build of its own), but it has a web view: the call runs ElevenLabs' browser client there, out of sight, with the microphone (`components/mo-voice.tsx`, the page in `mo-voice-page.ts`), and the call screen is the browser's (`components/mo-call.tsx`). The client is the very file installed with `@elevenlabs/react` (`@elevenlabs/client` 1.38.0, `dist/lib.iife.js`), fetched from jsDelivr or else unpkg and refused unless its SHA-384 matches; the page has an https address, so the web view lets it use the microphone. During a call the phone's sound goes to the loudspeaker, and the music pauses (on the web too). Checked in Chrome with the page alone, as in the web view (spoken map swap and dig, tool calls and voice levels reaching the app); not yet on a real iPhone.

**Save to Deezer**, at the top of the Mix feed, beside Play in the mix's list and on the Spyglass's find, writes the tracks as a new playlist in your Deezer account (Maxence's `POST /compte/playlist`; `src/components/save-to-deezer.tsx`, whose `useSaveToDeezer` serves both the feed's pill and the lists' button). Not connected, the tap opens Deezer's login first ("Connecting…"), then writes ("Saving…"). Each write creates a new playlist on Deezer, so the app remembers what it wrote (`exported` in the store, keyed by the mix's tracks): the feed and the list then both read **Open in Deezer**. The playlist is named after the artists the mix was dug from, each once (`mixForDeezer`).

The two animations come from Aurian's whiteboard, where "cohérence" and "exploration" describe what each path does: they are not names. The text uses the brand's two faces, Bricolage Grotesque and Onest (`@expo-google-fonts`).

**Settings** shows what Mo has learned of your ear, with nothing to fill in (`src/components/ear.tsx`): Mo's attention as 100 gems, one colour per layer of the skeleton (a waffle: for five shares of a whole, a pie's slices blur under 5 %), each layer's share and how far it moved from the even start; what each kind of signal weighs, as a diverging bar with its signed total and an arrow; the songs that taught Mo the most; and Start over. It moves once, on arrival, with transforms only, and not at all when motion is reduced.

There is **no settings step**. Mo learns which layers of the skeleton matter to you from what you do (`mobile/src/lib/learning.ts`): a replay from the start, a long listen, a like and an add to your playlist pull the next mixes toward that track's strongest layers; leaving a track within 10 seconds pushes them away. A quarter of the weight always stays spread evenly, and the weights only shape the *next* mix: the one on screen never changes under the listener. The mix screen says it once there is something to say: "Mo is learning your ear: Bass matters most to you so far."

Then, as before:

1. Tap the bar at the bottom to open the **full player**: cover, seek bar, previous / next, **add to your playlist**, like, why the track is in the mix, and for an emerging artist "Compare the bass lines" (your pick, then this track) and a support card.
2. Play the whole mix and let a liked discovery finish: one short Gradium reminder can follow. Skipping does not trigger it.
3. **Watch the recap** at the end of the playlist: slides about what you did, reworded by the agent when its result is in. Only the top discovery is voiced.
4. The **Verynext artist page**: your place among the 500 monthly listeners that double the artist's Deezer royalties, the current goal, your support and rank, top tracks, and the journey of past goals.
5. **Support** opens a sheet: any amount, monthly or once. It shows the tier it unlocks and where it puts you among the supporters.

Mo's scenes are in `mobile/assets/mo/` (5 s loops, H.264 720 px, and their first frames); `mobile/src/components/mo.tsx` plays a loop only while its screen is in front and the app is active, and shows the still alone when motion is reduced. The stills and loops were made with Higgsfield (GPT Image 2.6, Seedance 2.5) from Mo's reference render; the exploration loop was redone once, its gems were dark at the start.

## On iOS and Android

- **Expo Go, now, with no account at all**: on the same Wi-Fi as this computer, scan the QR code of `npx expo start --lan` with the iPhone's camera (or open `exp://<this computer's IP>:8081`). The dev server's manifest is anonymous (`scopeKey` `@anonymous/…`): neither an Expo login nor an Apple developer account is asked for, only Expo Go from the App Store and the local network permission. If Expo Go asks for an Expo login (it can, to open a published update), take this way: the app talks to the engine at the Mac's Wi-Fi address in both cases. Mo's call works there too; his line needs the phone to reach the internet.
- **The EAS project**: `@aurianebgy/keymotion` (linked in `app.json`; this Mac has neither the Android SDK, nor a recent JDK, nor Xcode, so builds run in Expo's cloud). Logging in from a shell without prompts: `npx eas-cli login --device --non-interactive`, then `--resume <id> --match <number shown in the browser>`.
- **Android, an APK to install**: [the APK 1.0.1](https://expo.dev/artifacts/eas/WhX8m_XMaay63uzsIn2zzgF76UurBMc6ntgVDeTLL8A.apk) (29 November: the web view for Mo's call, and the engine reachable over plain http; open the link on the phone, allow installing from the browser). The first APK (1.0.0) could not reach the engine and lacks the web view: replace it. It follows the `preview` channel, so each update published there reaches it at its next launch or the one after; build again only after a native change (a new library, `app.json`): `npx eas-cli build -p android --profile preview` (the build page gives the APK's link and QR code).
- **iPhone, through Expo Go** (the team has no Apple Developer account): the app is published as an update on the `preview` channel; scan its QR code with the iPhone's camera (it opens Expo Go), or open `exp://u.expo.dev/cd5aa1c3-c7b1-49fc-a98c-0cd622b7dc6a/group/<update group>` (the group of the latest publish is on the project's Updates page). Republish after a change: `npx eas-cli update --channel preview --environment preview --message "…"`. The Android APK, on the same channel, also picks up these updates. `eas.json` carries the engine's address (`EXPO_PUBLIC_ENGINE_URL`, the Mac on the venue Wi-Fi): `.env.local` does not travel with the build. Without the engine, the app builds its mix with the stand-in.
- Checked: `npx expo-doctor` (20 of 20), and the iOS and Android bundles build (`npx expo export --platform ios --platform android`), without the ElevenLabs SDK in them. Before each publish the exported bundle is searched for every private key we hold: the only one inside is `EXPO_PUBLIC_API_TOKEN`, public by design (Expo writes `EXPO_PUBLIC_*` into the app) and only good for the media server on the Wi-Fi.
- The icons, the Android adaptive icon and the launch screen are Mo (from his call still); they were Expo's.

## The server (`app/server`)

One small Node server, deployed on a single-node k3s on the team VPS by `app/server/deploy.sh`:

| Route | What it does |
|---|---|
| `GET /voice?text=` | the sentence spoken by Gradium. The Gradium key lives only here |
| `GET /bass?id=` | 8 seconds of a Deezer preview with only what is under 200 Hz, raised one octave so a phone speaker can play it |
| `POST /recap` | starts a **one-off Kubernetes job** running a headless Claude agent, and returns its result once ready (about 20 s). The agent rewords the recap slides and picks an album cover per artist; its only tool is fetching from `api.deezer.com` |

Every result is cached on disk. Every route needs `?k=<token>`. Whatever the agent returns is checked: wrong shape, a text that is too long or an image that is not on Deezer's image host falls back to the app's own slide.

For a local demo, run it next to the engine: `cd app/server && HOST=0.0.0.0 PORT=8080 API_TOKEN=<the app's EXPO_PUBLIC_API_TOKEN> GRADIUM_API_KEY=<…> node server.mjs` (read both from the env files without printing them). `mobile/.env.local` carries a random token and `EXPO_PUBLIC_API_URL=http://<this computer's IP>:8080`, so phones on the same Wi-Fi get the voice too, and anything without the token gets a 401. Without a token, keep it to this computer (`HOST=127.0.0.1`). Without the server the app stays silent: no promo, no voiced recap, no Mo in the Mix, no Compare bass.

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
| 1-2. Analysis and recommendation | `mobile/src/lib/recommend.ts` | Calls the engine's `POST /playlist` when `EXPO_PUBLIC_ENGINE_URL` is set: English `raisons` (one per line in the player), the weights Mo learned from the listener (`lib/learning.ts`), the Remix sentence, and a pool of 5 emerging artists of which 2 are drawn; `explore()` digs wide from a vein (`POST /grappes`), 5 of the 10 closest, kept closest first (`lib/emerging.ts`, Maxence's idea). Otherwise a stand-in: related artists, most fans first, then fewest | Played in a browser against the running engine on 28 November. For a pitch where the same two artists must come up, set `EMERGING_POOL` to 2 |
| 3. Promo and recap | `mobile/src/lib/promo.ts`, `recap.ts`, `signals.ts` | Rules decide what is said (played, liked, backed). The recap is reworded by the agent job; the promo sentences are still fixed | Let the agent write the promos too |
| 4. Verynext | `mobile/src/lib/verynext.ts`, `src/app/artist/[id].tsx`, `src/app/support.tsx` | Goals, journey, listener counts and other supporters are made up from the artist id, and labelled as such. No payment | A backend for profiles and pledges |

Not built: signing in with a Deezer account, and full-track playback through the Deezer SDK (previews are 30 seconds).

## Layout of `mobile/src`

- `app/` screens (Expo Router): `(tabs)/` holds Music, Search, Verynext and Settings; `map` (Treasure map), `explore` (Spyglass), `playlist`, `recap`, `artist/[id]` and `support` open on top.
- `components/` Mo (`mo.tsx`; on the phone with the listener: `mo-calling.tsx`, the call `mo-call.tsx`, its line `mo-voice.web.tsx` / `mo-voice.tsx` / `mo-voice-page.ts`), the parchment map, the gem card, the cover mosaic (four covers, or the first one alone), the Settings dashboard (`ear.tsx`), track row, mini player, picks bar, buttons and text; on the web, `app-tabs.web.tsx` stands in for the native tab bar with the same icons and the current tab lit.
- `lib/` Deezer client, the seams above, `voice.ts` (clips from the server, with the phone voice as fallback) and `store.tsx` (picks, mix, likes, plays, supports, audio player; saved on the device).

## Pitfalls already paid for (web build)

- **One file per screen**: a `*.web.tsx` copy hides every change from the phone without a conflict or a warning (the phone kept Eugene's first screens until 29 November). Only what is meant to differ is split, and each file says why: Mo's line (`mo-voice`), the tab bar and the picks bar (`app-tabs`, `picks-bar`), the home's top (`home-top`). Check the phone too: ask the dev server for its code (`entry.bundle?platform=ios`), not only Chrome.
- **React Native does not wrap a row of shrinkable blocks**: where the browser puts a block whose basis no longer fits on a new line, a phone squeezed the blocks into one line (the Spyglass's door, its words 110 px wide off the screen). Rows meant to wrap are columns on a phone: `wrapRow` and `wrapItem` in `constants/layout.ts`.
- **After deleting and recreating a `*.web.tsx`, restart Expo with `--clear`**: the browser's server render kept the old file (the native tab bar) while the page used the new one, and React reported a hydration mismatch.
- **SVG ids**: an id made with `useId` differed between the server render and the page; a drawing repeated with identical definitions can share a fixed id.
- **A button inside a button**: on the web it is invalid HTML (React warns), on a phone the outer one can take the tap. Put the two side by side, the smaller on top (`zIndex`), as on the Your mix banner.
- **react-native-webview 14 types its component with props `WebViewProps & undefined`**, which TypeScript reduces to never: use `WebView<object>` (an instantiation expression; nothing changes at run time).
- **An Android release build refuses plain http** (the engine at `http://<Mac>:8787` on the Wi-Fi): `expo-build-properties` with `android.usesCleartextTraffic` in `app.json` (from APK 1.0.1; the first APK could not reach the engine).
- **A new native module means a new build and a new version**: `react-native-webview` came with 1.0.1, so updates published since (runtime 1.0.1) never reach the 1.0.0 APK, which lacks it.
- **Start Expo without `CI=1`**, its input closed so it asks nothing: `npx expo start --lan --port 8081 < /dev/null`. It then watches the files and hot-reloads an edit on the phone. With `CI=1` it watches nothing: every edit needs a restart, which reloads the app on every connected phone and plays the opening again.
- **No size read from the window**: the web build is rendered on the server first, where there is none; a size read from the window breaks the hydration. Let the room decide (flex wrap); render the video on the client only.
- **No `entering` animation with custom starting values** (`withInitialValues`, `Keyframe`) on an element that sits in the flow: on the web, Reanimated leaves it in `position: absolute` once the animation ends (its cleanup for custom animations saves the position), and what follows slides under it. Presets (`ZoomIn`, `FadeIn`…) do not take that path; for anything else, drive a shared value by hand (`gem-card.tsx`, the bars in `ear.tsx`).
- **React Native flex is not the web's**: a box does not shrink below its basis without `flexShrink: 1`; a wrapping box's lines do not stretch without `alignContent: 'stretch'`; and on the web a grow factor below 1 hands out only part of the free space, so grow factors stay at 1 or more.
- **`npm install` while Expo watches the files** overflows macOS's limit of open files per process (EMFILE: 10,240, `kern.maxfilesperproc`; no Watchman here): Expo stops. Start it again after an install.
- **The first opening of a new screen in development** waits for Metro to bundle it (about 10 s for the call and the ElevenLabs SDK): open it once before a demo.
- **An interrupted `play()`**: expo-video's web player starts a `<video>` with `play()` and never waits for it; a loop that leaves the screen before it has started makes the browser reject that `play()` (AbortError), reported as an error by the development tools. `mo.tsx` gives every `play()` on the web a handler for that one rejection.
- **In a native tab, the screen's first scroll view is `automatic`, whatever it asks**: react-native-screens turns its `contentInsetAdjustmentBehavior` from `never` to `automatic` (expo-router's `NativeTabs` sets `overrideScrollViewContentInsetAdjustmentBehavior`, on by default), so on an iPhone the page already starts below the status bar. Adding `insets.top` as well left a 47 px empty band above the home (measured on Aurian's iPhone, 29 November). On Android expo-router pads only the bottom, so there the app adds the status bar itself (`components/home-top.tsx`). A screen outside the tabs keeps what it asks (the Mix, `never`).
- **The browser's focus ring** around a text field is removed with `outlineStyle: 'none'` (cast to `TextStyle`), and the field shows its focus with its own violet border instead.
