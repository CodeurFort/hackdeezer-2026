// The Keymotion media server (app/server). In development it is reached on port 8080; an installed build sets EXPO_PUBLIC_API_URL.
const BASE = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8080';
export const publicPreview = process.env.EXPO_PUBLIC_RELEASE_PREVIEW === '1';

export const apiUrl = (path: 'voice' | 'bass' | 'recap', params: Record<string, string | number> = {}) =>
  `${BASE}/${path}?k=${process.env.EXPO_PUBLIC_API_TOKEN ?? ''}` +
  Object.entries(params)
    .map(([name, value]) => `&${name}=${encodeURIComponent(value)}`)
    .join('');
