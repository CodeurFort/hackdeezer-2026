export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }) {
  // Expo WebBrowser consumes this callback itself. Keep the open track sheet mounted while it saves.
  if (path.startsWith('keymotion://deezer-return?')) return initial ? '/' : '';
  return path;
}