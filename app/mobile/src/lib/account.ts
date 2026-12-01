import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';

import type { Track } from './deezer';
import { deezerLogin } from './deezer-login';
import { atMostOneKnown, drawEmerging } from './emerging';

// Browser development keeps Vite's localhost callback. A phone uses the public HTTPS account proxy.
const ENGINE = process.env.EXPO_PUBLIC_ENGINE_URL;
const WEB = process.env.EXPO_PUBLIC_WEB_URL ?? 'http://localhost:3000';
const MOBILE_API = process.env.EXPO_PUBLIC_DEEZER_URL;
const MOBILE_RETURN = 'keymotion://deezer-return';
const MOBILE_HTTPS = MOBILE_API?.startsWith('https://') ? MOBILE_API.replace(/\/$/, '') : undefined;
// A phone without the HTTPS address talks to the engine on the Wi-Fi (the Mac), and logs in to Deezer in a web view of
// its own (app/deezer-login.tsx), where Deezer's way back to localhost:3000 is caught instead of loaded.
const IN_APP_LOGIN = Platform.OS !== 'web' && !MOBILE_HTTPS && !!ENGINE;
const ACCOUNT_API = Platform.OS === 'web' ? ENGINE : (MOBILE_HTTPS ?? ENGINE);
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
  if (!ACCOUNT_API) throw new AccountError('Deezer connection is not configured for this build.');
  await loaded;
  const res = await fetch(`${ACCOUNT_API}${path}`, {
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
export async function account() {
  // A build without the account address (a phone, until the HTTPS one is set) cannot log in: it says so plainly, so no
  // screen offers a "Connect Deezer" that could do nothing.
  if (!ACCOUNT_API) return { configure: false, connecte: false, mobile: false };
  const info = await call<{ configure: boolean; connecte: boolean; mobile?: boolean }>('/compte');
  return { ...info, configure: info.configure && (Platform.OS === 'web' || !!info.mobile || IN_APP_LOGIN) };
}

/**
 * On phones the deep link carries a one-time code, not a session. Only the app that opened the login can redeem it.
 * Call it straight from a tap: browsers block popups opened later.
 */
export async function connectDeezer(): Promise<boolean> {
  if (IN_APP_LOGIN) return deezerLogin();
  if (Platform.OS !== 'web') {
    if (!ACCOUNT_API) throw new AccountError('Deezer connection is not configured for this build.');
    const verifier = Array.from(await Crypto.getRandomBytesAsync(32), (b) => b.toString(16).padStart(2, '0')).join('');
    const hash = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, verifier, { encoding: Crypto.CryptoEncoding.BASE64 });
    const challenge = hash.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const url = `${ACCOUNT_API}/compte/connexion-mobile?defi=${challenge}`;
    const r = await WebBrowser.openAuthSessionAsync(url, MOBILE_RETURN);
    if (r.type !== 'success') return false;
    const code = Linking.parse(r.url).queryParams?.code;
    if (typeof code !== 'string') throw new AccountError('Deezer did not complete the connection.');
    const result = await call<{ session: string }>('/compte/mobile', { code, verificateur: verifier });
    await setSession(result.session);
    return true;
  }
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
