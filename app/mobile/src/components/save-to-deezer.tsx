import { useEffect, useRef, useState } from 'react';
import { Linking, StyleSheet, View, type ViewStyle } from 'react-native';

import { account, AccountError, connectDeezer, savePlaylist } from '@/lib/account';
import { artistNames, type Track } from '@/lib/deezer';
import { useStore } from '@/lib/store';

import { Button, T } from './ui';

// Writes a mix into the listener's Deezer account as a playlist (Maxence's POST /compte/playlist), once: the link is
// remembered with the mix's tracks, and the button then opens the playlist on Deezer instead of writing it again.
// Not connected: the tap opens Deezer's login first (straight from the tap, or the browser blocks the popup), then
// writes. An engine started without Deezer's key shows no button: there is nowhere to write.

type State = 'idle' | 'connecting' | 'saving' | 'error';

/** How a mix is named in Deezer: by the artists of the songs it was dug from, then the emerging artists it found. */
export const mixForDeezer = (seeds: Track[], tracks: Track[]) => ({
  title: `Keymotion: inspired by ${artistNames(seeds, 3)}`,
  description: `Your songs, then emerging artists Mo, the mole, found under their style: ${artistNames(tracks.filter((t) => t.emerging))}.`,
});

/** The saving itself, shared by the button of the lists and the pill of the Mix feed: the same mix is written once. */
export function useSaveToDeezer(tracks: Track[], title: string, description: string) {
  const { exported, rememberExport } = useStore();
  const key = tracks.map((t) => t.id).join(',');
  const link = exported[key];
  const [deezer, setDeezer] = useState<'checking' | 'unset' | 'off' | 'connected'>('checking');
  const [state, setState] = useState<State>('idle');
  const saving = useRef(false);

  useEffect(() => {
    let alive = true;
    account()
      .then((a) => alive && setDeezer(!a.configure ? 'unset' : a.connecte ? 'connected' : 'off'))
      .catch(() => alive && setDeezer('unset'));
    return () => {
      alive = false;
    };
  }, []);

  const save = async () => {
    if (link) return void Linking.openURL(link);
    if (saving.current) return;
    saving.current = true;
    try {
      if (deezer !== 'connected') {
        setState('connecting');
        if (!(await connectDeezer())) return void setState('idle');
        setDeezer('connected');
      }
      setState('saving');
      const r = await savePlaylist(title, description, tracks.map((t) => t.id));
      rememberExport(key, r.lien);
      setState('idle');
    } catch (e) {
      // The session may have expired on the engine's side: the next tap logs in again.
      if (e instanceof AccountError && e.reconnect) setDeezer('off');
      setState('error');
    } finally {
      saving.current = false;
    }
  };

  return {
    shown: deezer !== 'checking' && deezer !== 'unset' && tracks.length > 0,
    link,
    state,
    busy: state === 'connecting' || state === 'saving',
    save,
  };
}

export function SaveToDeezer({ tracks, title, description, style }: { tracks: Track[]; title: string; description: string; style?: ViewStyle }) {
  const { shown, link, state, busy, save } = useSaveToDeezer(tracks, title, description);
  if (!shown) return null;
  const label = link
    ? 'Open in Deezer'
    : state === 'connecting'
      ? 'Connecting to Deezer…'
      : state === 'saving'
        ? 'Saving to Deezer…'
        : 'Save to Deezer';
  return (
    <View style={[styles.wrap, style]}>
      <Button secondary label={label} onPress={save} disabled={busy} accessibilityHint={link ? 'Opens the playlist on Deezer' : 'Writes this mix as a playlist in your Deezer account'} />
      {(link || state === 'error') && (
        <T type="small" color="textSecondary" style={styles.note} accessibilityLiveRegion="polite">
          {link ? 'Saved in your Deezer account.' : 'Deezer did not take the playlist. Try again.'}
        </T>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  note: { textAlign: 'center' },
});
