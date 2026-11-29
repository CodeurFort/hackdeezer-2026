import type { Weights } from './learning';
import { strongest } from './learning';
import { layer } from './priorities';

export { bestSong, callContext, isMood, matchPick, MOODS, moodOf, songQueries, withoutTags, type Mood, type Path, type Target } from './mo-talk';

// Mo on the phone: the live voice agent (ElevenLabs Agents, engine/keymotion/mo.py) that calls the listener and sends
// them down one of the two paths. This file is shared by the web call (mo-call.web.tsx) and the phone's stand-in.

const ENGINE = process.env.EXPO_PUBLIC_ENGINE_URL;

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
  if (!ENGINE) throw new Error('no-engine');
  const res = await fetch(`${ENGINE}/mo/appel`);
  const data = await res.json().catch(() => ({}));
  if (!res.ok || typeof data.signed_url !== 'string') throw new Error(res.status === 503 ? 'not-installed' : 'unreachable');
  return data.signed_url;
}

/** The layers Mo has learned matter most to this ear, named for his context ("bass", "tempo"). */
export const earOf = (learned: Weights) => strongest(learned).map((id) => layer(id).label.toLowerCase());
