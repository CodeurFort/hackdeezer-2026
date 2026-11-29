# Product

<!-- impeccable:product-schema 1 -->

## Platform

web, iOS and Android (one Expo app)

## Stack

Since 28 November at 23:20 (Aurian), the demo is Eugene's Expo app (`app/mobile`, React Native, Expo Router), in the browser and on phones, with what the first web app had best (the treasure map, the Keymotion home, the gem cards, the fonts). It talks to the Keymotion engine (`engine/`, Python, port 8787). The first web app (`app/web`, React + Vite + TypeScript) stays for the browser's Deezer login: its server holds `http://localhost:3000`, the only address Deezer's login accepts.

## Users

Deezer listeners who love some songs and want to discover artists who are just starting out, without wading through a genre chart. During the hackathon, the first user is the jury watching a 6-minute pitch on a laptop, then anyone trying it on Aurian's Mac.

## Product Purpose

Keymotion finds what the songs you love share under their style, « ta veine », and brings you two emerging artists in that vein. Success: the listener hears an unknown artist and recognises why it fits, from a reason they can verify by ear.

## Positioning

Discovery by the skeleton of the sound, not by genre or popularity: five layers measured from the audio (melody and scale, harmony, bass, rhythm, tempo), and every reason comes from a measurement. A neighbouring product could not truthfully copy « the bass walks down step by step, like in Fille à Papa » without measuring it.

## Operating Context

- **Treasure map** (exploration ciblée): the listener picks 1 to 3 songs they love, and the engine digs for songs that share their skeleton; what matters to them is learned from what they do (replays, long listens, likes, adds, quick skips), never asked. It ends in « Your mix »: their songs, then 2 emerging artists.
- **Spyglass** (exploration large): the listener connects their Deezer account; the engine reads their favourite tracks, finds the 3 that are most alike, and explores from that vein. It aims wide and ends in « What Mo found »: 5 emerging artists, none of the songs they already know.
- Each emerging artist comes with its reasons and a 30-second preview, which Mo introduces first in Eugene's Gradium voice; each opens on their Verynext page, up to backing them (made-up numbers, no payment, said on screen).
- Shown live at the pitch (Sunday 29 November, 12:00 code freeze), on a laptop, at the Deezer venue.

## Capabilities and Constraints

- The engine measures 30-second Deezer previews; a song never analysed before costs a few seconds; the engine keeps Deezer answers 10 minutes in memory.
- Deezer login: Authorization Code + PKCE, scope `all`, redirect exactly `http://localhost:3000/callback`; no secret in the browser; favourites through Pipe (GraphQL).
- Nothing from Deezer goes into the repository (rule 4); code is written during the hackathon (rule 3).
- Emerging = fewer than 50,000 fans on Deezer.

## Brand Commitments

- Name: **Keymotion**, one word, capital K. Mascot: **Mo, the mole**, chosen by Aurian on 28 November: almost blind, he only has his ears; he digs under the style to the skeleton, follows your vein and brings emerging artists to light; his headlamp is the spotlight. The app opens on Mo mining; on the home, Mo sits in the Your mix banner, dressed as the listener chose (a flat drawing on phones), and the two paths show their tool: a treasure map and a spyglass, on white.
- The words and the voice are in `docs/marque.md`: « ta veine », « artiste émergent », the playlist is the listener's 1 to 3 songs then 2 emerging artists (Treasure map), or 5 emerging artists and none they know (Spyglass); the app speaks English and says « you »; fictional data is always announced on screen; never claim a partnership with Deezer Next.
- Existing colours: background `#0F0D13`, violet `#A238FF`, gradient `#FF5C8A` `#A238FF` `#3D5AFE`.

## Evidence on Hand

- Mascot renders: Mo's poses and loops in `app/mobile/assets/mo/` and `app/web/public/mo/` (28 November), and the flat Mo to dress in `app/mobile/assets/mascot/` (29 November).
- Real engine results on Aurian's 5 songs (Fille à Papa, Les diamants de Bokassa, Weekend In Texas, Dedans, Phone Keys Wallet): emerging artists 1D1R and JEY BROWNIE, and the reason « the bass walks down step by step » found 5 times out of 5.
- No users, no testimonials, no figures beyond what the engine measures: none may be invented.

## Product Principles

1. Every reason is a measurement, said in plain words.
2. The listener's ear is the judge: a reason must be checkable by listening.
3. Emerging artists are the destination, known artists the way in.
4. Mo makes the digging visible: waiting is part of the story, never a blank screen.
