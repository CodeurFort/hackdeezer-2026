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
2. **Create my mix** opens the playlist: 3 names you know, then emerging artists.
3. Like an emerging artist's track and a small promo appears under it, with a link to support them.
4. **Watch the recap** at the end of the playlist plays story-style slides about the artists, each with a button to their page.
5. The **Verynext artist page** shows the artist, the goal they are raising money for, top tracks and posts. **Support** opens a sheet: a monthly tier or a one-off gift toward the goal.
6. The **Verynext** tab lists the artists you support and the emerging artists from your mix.

## Where each team task plugs in

| Task | File | Today | To do |
|---|---|---|---|
| 1-2. Analysis and recommendation | `mobile/src/lib/recommend.ts` | Stand-in: related artists from the public API, the 3 with the most fans first, then the ones with the fewest | Replace the body of `recommend(seeds)` with a call to the engine. Return tracks in order, with `emerging: true` on the emerging ones |
| 3. Recap agent and voice | `mobile/src/lib/recap.ts` | Slides are templated on the phone, no voice | Replace `buildRecap` with a call to the agent service. `Slide.audioUrl` is ready for the Gradium narration, the screen does not play it yet |
| 4. Verynext | `mobile/src/lib/verynext.ts`, `src/app/artist/[id].tsx`, `src/app/support.tsx` | Goals, tiers, supporter counts and posts are made up from the artist id. Support is kept in memory, no payment | A backend for profiles and pledges |

Not built yet: signing in with a Deezer account (the OAuth redirect is `localhost:3000/callback`, so it needs the kit's relay), and full-track playback through the Deezer SDK. The JFrog `.npmrc` for the SDK goes in `mobile/.npmrc`; it holds a token and is git-ignored.

## Layout of `mobile/src`

- `app/` screens (Expo Router): `(tabs)/` holds Music, Search and Verynext; `playlist`, `recap`, `artist/[id]` and `support` open on top.
- `components/` track row, mini player, picks bar, buttons and text.
- `lib/` Deezer client, the three seams above, and `store.tsx` (picks, mix, likes, supports, audio player).
