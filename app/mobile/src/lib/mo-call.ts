import type { Weights } from './learning';
import { publicPreview } from './api';
import { strongest } from './learning';
import { layer } from './priorities';

export { bestSong, callContext, isMood, matchPick, MOODS, moodOf, songQueries, withoutTags, type Mood, type Path, type Target } from './mo-talk';

// Mo on the phone: the live voice agent (ElevenLabs Agents, engine/keymotion/mo.py) that calls the listener and sends
// them down one of the two paths. This file is shared by the web call (mo-call.web.tsx) and the phone's stand-in.

const CALL_URL = process.env.EXPO_PUBLIC_MO_CALL_URL;
export const moCallConfigured = !publicPreview && !!CALL_URL;

// Mo rings once per visit: once per launch, and on the web once per tab session (a reload is not a new visit). He leaves
// the listener time to look around first (Aurian, 29 November: "let us discover"): the home asks how long it has been.
const startedAt = Date.now();
export const sinceStart = () => Date.now() - startedAt;
let offered = false;
const OFFERED = 'keymotion:mo-called';
export function callOffered() {
  if (offered) return true;
  try {
    return typeof sessionStorage !== 'undefined' && sessionStorage.getItem(OFFERED) === '1';
  } catch {
    return false;
  }
}
export function markCallOffered() {
  offered = true;
  try {
    if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(OFFERED, '1');
  } catch {
    // storage blocked: the module flag is enough for this visit
  }
}

/** A signed address for one conversation with Mo, from the engine: the ElevenLabs key never reaches the app. */
export async function signedUrl(): Promise<string> {
  if (!moCallConfigured || !CALL_URL) throw new Error('not-installed');
  const abort = new AbortController();
  const timeout = setTimeout(() => abort.abort(), 5000);
  try {
    const res = await fetch(CALL_URL, { signal: abort.signal });
    if (!res.ok) throw new Error(res.status === 503 ? 'not-installed' : 'unreachable');
    const { signed_url } = await res.json();
    if (typeof signed_url !== 'string' || new URL(signed_url).origin !== 'wss://api.elevenlabs.io') throw new Error('unreachable');
    return signed_url;
  } finally {
    clearTimeout(timeout);
  }
}

/** The layers Mo has learned matter most to this ear, named for his context ("bass", "tempo"). */
export const earOf = (learned: Weights) => strongest(learned).map((id) => layer(id).label.toLowerCase());
