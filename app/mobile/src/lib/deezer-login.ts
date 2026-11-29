import { router } from 'expo-router';

// The phone's Deezer login, as a promise: connectDeezer() (lib/account.ts) opens the login screen (app/deezer-login.tsx)
// and waits; the screen says how it ended, logged in or not. A second request ends the first as not logged in.

let pending: ((ok: boolean) => void) | null = null;

export function deezerLogin(): Promise<boolean> {
  pending?.(false);
  return new Promise((resolve) => {
    pending = resolve;
    router.push('/deezer-login');
  });
}

export function loginDone(ok: boolean) {
  const done = pending;
  pending = null;
  done?.(ok);
}
