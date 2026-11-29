import { Platform } from 'react-native';

// Public Deezer API: no key needed, gives search, charts, artists and 30 s previews.
// It sends no CORS headers, so web goes through the /dz proxy route.
const BASE = Platform.OS === 'web' ? '/dz' : 'https://api.deezer.com';

export type Artist = {
  id: number;
  name: string;
  picture_medium?: string;
  picture_xl?: string;
  nb_fan?: number;
};

export type Track = {
  id: number;
  title: string;
  duration: number;
  preview: string;
  artist: Artist;
  album: { title: string; cover_medium: string; cover_xl: string };
  /** Set by the recommendation engine: true for the emerging-artist part of a mix. */
  emerging?: boolean;
  /** Set by the recommendation engine: why this track is in the mix, one sentence each. */
  raisons?: string[];
  /** Set by the stand-in recommender: the picked track this one was reached from. */
  viaId?: number;
  /** Set by the recommendation engine: how close this track is to your picks, 0 to 1 per layer (null: not measured). */
  similarites?: Partial<Record<'gamme' | 'harmonie' | 'basse' | 'rythme' | 'tempo', number | null>>;
};

async function dz<T>(path: string, waits = [700, 1500, 3000]): Promise<T> {
  const res = await fetch(BASE + path);
  if (!res.ok) throw new Error(`Deezer API ${res.status}`);
  const json = await res.json();
  // Code 4 is Deezer's quota: 50 calls per 5 s, counted per network address, so a shared Wi-Fi uses it up together. It clears in seconds.
  if (json.error?.code === 4 && waits.length) {
    await new Promise((r) => setTimeout(r, waits[0] + Math.random() * 300));
    return dz(path, waits.slice(1));
  }
  if (json.error) throw new Error(json.error.message ?? 'Deezer API error');
  return json;
}

const list = <T>(path: string) => dz<{ data: T[] }>(path).then((r) => r.data);

export const searchTracks = (q: string) => list<Track>(`/search?q=${encodeURIComponent(q)}&limit=25`);
export const chartTracks = () => list<Track>('/chart/0/tracks?limit=20');
export const chartArtists = () => list<Artist>('/chart/0/artists?limit=5');
export const getTrack = (id: number) => dz<Track>(`/track/${id}`);
export const getArtist = (id: number) => dz<Artist>(`/artist/${id}`);
export const artistTop = (id: number, limit = 5) => list<Track>(`/artist/${id}/top?limit=${limit}`);
export const relatedArtists = (id: number) => list<Required<Artist>>(`/artist/${id}/related?limit=20`);

export const formatFans = (n = 0) =>
  n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}K` : String(n);

/** The artists of these songs, each named once (two picks by Drake say "Drake", not "Drake, Drake"). */
export const artistNames = (tracks: Track[], max = Infinity) =>
  [...new Set(tracks.map((t) => t.artist.name.trim()))].slice(0, max).join(', ');
