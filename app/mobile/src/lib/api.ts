// The Keymotion media server (app/server). Locally it runs on port 8080; an installed build sets EXPO_PUBLIC_API_URL.
const BASE = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8080';

export const apiUrl = (path: 'voice' | 'bass', param: string, value: string | number) =>
  `${BASE}/${path}?k=${process.env.EXPO_PUBLIC_API_TOKEN ?? ''}&${param}=${encodeURIComponent(value)}`;
