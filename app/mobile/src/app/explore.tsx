import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { Linking, ScrollView, StyleSheet, View } from 'react-native';

import { MiniPlayer } from '@/components/mini-player';
import { MoEmpty, MoScene } from '@/components/mo';
import { Status } from '@/components/status';
import { SupportBlock } from '@/components/support-block';
import { TrackRow } from '@/components/track-row';
import { Button, T } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useAsync } from '@/hooks/use-async';
import { account, AccountError, connectDeezer, type DigStep, setSession, spyglass, writePlaylist } from '@/lib/account';
import { explore } from '@/lib/recommend';
import { useStore } from '@/lib/store';

// Opened in the login popup, back from Deezer: hand the address (and its session) to the app's window, then close.
WebBrowser.maybeCompleteAuthSession();

/** The Spyglass: Mo looks far through everything the listener loved, and digs a tunnel to artists they have never heard. */
export default function Explore() {
  const { kept, liked, plays, picks, learned, toggleLike, play } = useStore();
  const [round, setRound] = useState(0);

  // The listener's Deezer account, as on the web app: once connected, Mo digs from their liked songs.
  // Back from Deezer's login in the browser, the page opens on /explore?session=…: the session is kept, then dropped from the address.
  const { session } = useLocalSearchParams<{ session?: string }>();
  const [deezer, setDeezer] = useState<'checking' | 'off' | 'unset' | 'connected'>('checking');
  const [step, setStep] = useState('');
  useEffect(() => {
    let alive = true;
    (async () => {
      if (typeof session === 'string' && session) {
        await setSession(session);
        router.setParams({ session: undefined });
      }
      const a = await account().catch(() => null);
      if (alive) setDeezer(!a ? 'off' : !a.configure ? 'unset' : a.connecte ? 'connected' : 'off');
    })();
    return () => {
      alive = false;
    };
  }, [session]);
  const fromDeezer = deezer === 'connected';

  // What the listener loved, the most telling first: what they added, liked, heard to the end, then their picks.
  const loved = [
    ...new Set([
      ...kept.map((t) => t.id),
      ...Object.keys(liked).map(Number),
      ...Object.entries(plays)
        .filter(([, p]) => p === 'finished')
        .map(([id]) => Number(id)),
      ...picks.map((t) => t.id),
    ]),
  ];
  const key = deezer === 'checking' ? null : fromDeezer ? `spyglass:${round}` : loved.length > 0 ? `explore:${loved.join(',')}:${round}` : null;
  const dig = useAsync(key, () =>
    fromDeezer
      ? spyglass((s) => setStep(STEPS[s] ?? '')).catch((e) => {
          if (e instanceof AccountError && e.reconnect) {
            setSession(null);
            setDeezer('off');
          }
          throw e;
        })
      : explore(loved, picks, learned),
  );
  const found = dig.data?.tracks ?? [];

  // "Write down the mix": the 5 songs Mo found, into a new playlist of the listener's Deezer account.
  // Once per mix (each write creates a playlist); a new tunnel can be written again.
  // From the exploration (no account yet), the tap first opens Deezer's login; the songs on screen stay as they are.
  const [written, setWritten] = useState<{ key: string | null; state: 'writing' | 'done' | 'failed'; link?: string; error?: string }>();
  const write = written?.key === key ? written : undefined;
  const writeMix = () => {
    if ((write && write.state !== 'failed') || found.length === 0) return;
    setWritten({ key, state: 'writing' });
    const vein = dig.data?.vein;
    const ids = found.map((t) => t.id);
    // The login popup must open straight from the tap, so it is the first thing done.
    (fromDeezer ? Promise.resolve(true) : connectDeezer())
      .then((ok) => {
        if (!ok) throw new Error('connect Deezer first, then try again.');
        return writePlaylist(
          vein ? `Keymotion · ${vein}` : fromDeezer ? 'Keymotion · Spyglass' : 'Keymotion · Exploration',
          fromDeezer ? 'Emerging artists Mo found along your vein, by Keymotion.' : 'Emerging artists Mo found from the songs you loved, by Keymotion.',
          ids,
        );
      })
      .then(
        (r) => setWritten({ key, state: 'done', link: r.lien }),
        (e) => {
          if (e instanceof AccountError && e.reconnect) setDeezer('off');
          setWritten({ key, state: 'failed', error: e instanceof Error ? e.message : String(e) });
        },
      );
  };

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ paddingBottom: 120 }}>
        {(deezer === 'off' || deezer === 'unset') && (
          <View style={styles.header}>
            <T color="textSecondary">
              {deezer === 'unset'
                ? 'To dig from your liked songs, start the engine with DEEZER_CLIENT_ID.'
                : 'Connect Deezer and Mo digs from the songs you liked there.'}
            </T>
            {deezer === 'off' && (
              <Button
                label="Connect Deezer"
                onPress={() => connectDeezer().then((ok) => ok && setDeezer('connected'), () => {})}
                style={{ alignSelf: 'stretch' }}
              />
            )}
          </View>
        )}
        {!fromDeezer && deezer !== 'checking' && loved.length === 0 && (
          <MoEmpty title="Nothing in the spyglass yet" line="Pick a song in Search, or like a few in a mix: Mo looks far from what you love." />
        )}
        {dig.loading && (
          <View style={styles.digging}>
            <MoScene scene="exploration" label="Mo, the mole, digging a tunnel with a sack of gems on his back" />
            <T type="heading" style={{ textAlign: 'center' }}>
              Mo is digging a new tunnel
            </T>
            <T type="small" color="textSecondary" style={{ textAlign: 'center', maxWidth: 320 }}>
              Different styles, the same skeleton: from the songs you loved toward artists you have never heard.
            </T>
            {fromDeezer && !!step && (
              <T type="small" color="accent" style={{ textAlign: 'center' }}>
                {step}
              </T>
            )}
          </View>
        )}
        <Status loading={false} error={dig.error} />
        {found.length > 0 && (
          <>
            <View style={styles.header}>
              <T type="title">What Mo found</T>
              <T color="textSecondary">
                {dig.data?.vein ? `Along your vein: ${dig.data.vein}.` : 'From the songs you loved.'}
                {fromDeezer ? ' Found in your liked songs on Deezer.' : ''} Nothing you already know.
              </T>
              <Button label="Play" onPress={() => play(found[0], found)} style={{ alignSelf: 'stretch' }} />
              {deezer !== 'unset' && write?.state !== 'done' && (
                <Button
                  secondary
                  label={write?.state === 'writing' ? 'Writing the mix…' : 'Write down the mix on a Deezer playlist'}
                  disabled={write?.state === 'writing'}
                  onPress={writeMix}
                  style={{ alignSelf: 'stretch' }}
                />
              )}
              {write?.state === 'done' && write.link && (
                <Button
                  secondary
                  label="Saved in your Deezer · Open the playlist"
                  onPress={() => Linking.openURL(write.link!)}
                  style={{ alignSelf: 'stretch' }}
                />
              )}
              {write?.state === 'failed' && (
                <T type="small" color="textSecondary">
                  Mo could not write the playlist: {write.error}
                </T>
              )}
            </View>
            {found.map((t) => (
              <View key={t.id}>
                <TrackRow
                  track={t}
                  queue={found}
                  badge={
                    <T type="small" color="accent" style={styles.badge}>
                      EMERGING
                    </T>
                  }
                  action={{
                    icon: liked[t.id] ? 'heartFill' : 'heart',
                    label: liked[t.id] ? 'Unlike' : 'Like',
                    active: liked[t.id],
                    onPress: () => toggleLike(t),
                  }}
                />
                {liked[t.id] && (
                  <View style={styles.promo}>
                    <SupportBlock artist={t.artist} text={`You liked ${t.artist.name}. Help them make the next one.`} />
                  </View>
                )}
              </View>
            ))}
            <View style={styles.footer}>
              <Button secondary label="Dig another tunnel" onPress={() => setRound((n) => n + 1)} />
            </View>
          </>
        )}
      </ScrollView>
      <MiniPlayer floating />
    </View>
  );
}

// What Mo is doing during a dig from the Deezer account, step by step (the engine's `etape`).
const STEPS: Partial<Record<DigStep, string>> = {
  favoris: 'Reading your liked songs on Deezer',
  titres: 'Reading your liked songs on Deezer',
  analyse: 'Listening to the most recent ones',
  veine: 'Grouping them into veins',
  exploration: 'Digging along one vein',
};

const styles = StyleSheet.create({
  digging: { alignItems: 'center', gap: Spacing.three, padding: Spacing.four },
  header: { gap: Spacing.two, padding: Spacing.three },
  badge: { fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },
  promo: { marginHorizontal: Spacing.three, marginBottom: Spacing.two },
  footer: { padding: Spacing.four },
});
