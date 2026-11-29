import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';

import type { Track } from './deezer';
import { atMostOneKnown, drawEmerging } from './emerging';

// The listener's Deezer account, as the web app's Spyglass does it (engine/README.md): the engine logs them in and
// reads their liked songs; the secret never reaches the app.
// Deezer's login only accepts http://localhost:3000/callback, so the login goes through the web app's server (Vite,
// app/web) on this computer. The engine then sends the listener back here with a session id, which the app keeps and
// sends in the X-Keymotion-Session header instead of the browser's cookie.
// The login opens in a popup (a sheet in the simulator): the app itself stays where it is, on Expo's port 8081.
// Works for Expo in the browser and the iOS simulator on the computer running the web app; not on a phone.
const ENGINE = process.env.EXPO_PUBLIC_ENGINE_URL;
const WEB = process.env.EXPO_PUBLIC_WEB_URL ?? 'http://localhost:3000';
const KEY = 'keymotion:deezer-session';

let session: string | null = null;
const loaded = AsyncStorage.getItem(KEY).then((s) => (session = session ?? s)).catch(() => null);

export async function setSession(s: string | null) {
  session = s;
  await (s ? AsyncStorage.setItem(KEY, s) : AsyncStorage.removeItem(KEY)).catch(() => {});
}

export class AccountError extends Error {
  reconnect: boolean;
  constructor(message: string, reconnect = false) {
    super(message);
    this.reconnect = reconnect;
  }
}

async function call<T>(path: string, body?: object): Promise<T> {
  if (!ENGINE) throw new AccountError('The Spyglass needs the Keymotion engine (EXPO_PUBLIC_ENGINE_URL).');
  await loaded;
  const res = await fetch(`${ENGINE}${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', ...(session ? { 'X-Keymotion-Session': session } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) throw new AccountError(data.erreur ?? 'Not connected to Deezer', true);
  if (!res.ok) throw new AccountError(data.erreur ?? `Engine ${res.status}`);
  return data as T;
}

/** Is the engine set up for Deezer accounts, and is this listener logged in? */
export const account = () => call<{ configure: boolean; connecte: boolean }>('/compte');

/**
 * Opens Deezer's login in a popup (in the browser) or a sheet (in the simulator). Deezer sends the popup back to
 * /explore?session=… on the app's own address; that page hands the address to this one and closes
 * (WebBrowser.maybeCompleteAuthSession in explore.tsx). True once connected.
 * Call it straight from a tap: browsers block popups opened later.
 */
export async function connectDeezer(): Promise<boolean> {
  const back = Linking.createURL('explore');
  const url = `${WEB}/api/compte/connexion?retour=${encodeURIComponent(back)}`;
  const r = await WebBrowser.openAuthSessionAsync(url, back);
  if (r.type !== 'success') return false;
  const s = Linking.parse(r.url).queryParams?.session;
  if (typeof s !== 'string') return false;
  await setSession(s);
  return true;
}

/**
 * Writes these tracks, in this order, as a new playlist in the listener's Deezer account (Maxence's
 * POST /compte/playlist). Each call creates a new playlist: the caller remembers what it already wrote.
 */
export const savePlaylist = (title: string, description: string, ids: number[]) =>
  call<{ id: string; lien: string }>('/compte/playlist', { titre: title, description, ids });

export async function disconnectDeezer() {
  await call('/compte/deconnexion', {}).catch(() => {});
  await setSession(null);
}

export type DigStep = 'depart' | 'favoris' | 'titres' | 'analyse' | 'veine' | 'exploration' | 'fini' | 'erreur';
type Dig = {
  etape: DigStep;
  fait: number;
  total: number;
  erreur?: string;
  reconnecter?: boolean;
  // deja_aime: the track is already in the listener's Deezer favourites.
  resultat?: { tracks: (Track & { deja_aime?: boolean })[]; trio: { ids: number[]; veine?: string } };
};

// Like the web app: the engine ranks 10 emerging artists close to the vein, the app shows 5 of them.
const WIDE_POOL = 10;
const WIDE_SHOWN = 5;

/** The Spyglass on the listener's liked songs: one of their veins, and emerging artists along it. */
export async function spyglass(onStep?: (step: DigStep, done: number, total: number) => void) {
  const { fouille } = await call<{ fouille: string }>('/longue-vue', { langue: 'en', n_emergents: WIDE_POOL });
  for (;;) {
    await new Promise((r) => setTimeout(r, 700));
    const d = await call<Dig>(`/longue-vue/${fouille}`);
    onStep?.(d.etape, d.fait, d.total);
    if (d.etape === 'erreur') throw new AccountError(d.erreur ?? 'Mo hit a rock.', !!d.reconnecter);
    if (d.etape === 'fini' && d.resultat) {
      // The engine already keeps at most one liked song in its pool; checked again here, whatever the engine.
      const emerging = atMostOneKnown(d.resultat.tracks.filter((t) => t.emerging), (t) => !!t.deja_aime);
      return { tracks: drawEmerging(emerging, WIDE_SHOWN), vein: d.resultat.trio.veine ?? null };
    }
  }
}

/**
 * Writes the mix into a new playlist of the listener's Deezer account, tracks in the order given.
 * Every call creates another playlist: the screen offers it once per mix.
 */
export const writePlaylist = (title: string, description: string, ids: number[]) =>
  call<{ id: number; lien: string }>('/compte/playlist', { titre: title, description, ids });
