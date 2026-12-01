// Deezer's way back after its login page, read without being loaded: on a phone the login runs in the app's own web view
// (app/deezer-login.tsx) and Deezer sends it back to the address the engine registered (http://localhost:3000/callback),
// which only exists on the Mac. The app stops there, reads the code and the state, and hands them to the engine.

export type DeezerReturn = { code: string; etat: string } | { error: string };

/** The code and state (or the refusal) when `url` is Deezer's way back to `retour`; null for any other page. */
export function readReturn(url: string, retour: string): DeezerReturn | null {
  if (!url || !retour) return null;
  const [base, query = ''] = url.split('?', 2);
  if (base.replace(/\/$/, '') !== retour.replace(/\/$/, '')) return null;
  const q = new URLSearchParams(query.split('#', 1)[0]);
  const error = q.get('error') ?? q.get('error_reason');
  if (error) return { error };
  const code = q.get('code') ?? '';
  const etat = q.get('state') ?? '';
  return code && etat ? { code, etat } : { error: 'incomplete' };
}
