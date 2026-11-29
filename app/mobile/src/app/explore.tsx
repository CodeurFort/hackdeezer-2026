import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { GemCard } from '@/components/gem-card';
import { MiniPlayer } from '@/components/mini-player';
import { MoEmpty, MoScene } from '@/components/mo';
import { Status } from '@/components/status';
import { Button, Fonts, T } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';
import { account, AccountError, connectDeezer, type DigStep, setSession, spyglass } from '@/lib/account';
import { explore } from '@/lib/recommend';
import { useStore } from '@/lib/store';

// Opened in the login popup, back from Deezer: hand the address (and its session) to the app's window, then close.
WebBrowser.maybeCompleteAuthSession();

/** The Spyglass: Mo looks far through everything the listener loved, and digs a tunnel to artists they have never heard. */
export default function Explore() {
  const theme = useTheme();
  const { kept, liked, plays, picks, learned, play } = useStore();
  const [round, setRound] = useState(0);

  // The listener's Deezer account, as on the web app: once connected, Mo digs from their liked songs (Maxence).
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

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ paddingBottom: 140 }}>
        <View style={styles.page}>
          {/* Not connected: an invitation, while Mo still digs from what was loved in the app. An engine started without
              Deezer's key says nothing here: that is for the team, not for the listener. */}
          {deezer === 'off' && (
            <View style={[styles.connect, { backgroundColor: theme.backgroundElement }]}>
              <View style={styles.connectText}>
                <T style={{ fontFamily: Fonts.strong }}>Dig from your Deezer likes</T>
                <T type="small" color="textSecondary">
                  Connect Deezer and Mo digs from the songs you liked there.
                </T>
              </View>
              {/* Secondary: on this screen the first action stays Play, and the gems. */}
              <Button
                secondary
                label="Connect Deezer"
                onPress={() => connectDeezer().then((ok) => ok && setDeezer('connected'), () => {})}
                style={styles.connectButton}
              />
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
                <T type="small" style={styles.step} accessibilityLiveRegion="polite">
                  {step}
                </T>
              )}
            </View>
          )}
          <Status loading={false} error={dig.error} />
          {found.length > 0 && (
            <>
              <View style={styles.head}>
                <View style={styles.headText}>
                  <T type="title" style={styles.h1}>
                    What Mo found
                  </T>
                  <T color="textSecondary">
                    {dig.data?.vein ? `Along your vein: ${dig.data.vein}.` : 'From the songs you loved.'}
                    {fromDeezer ? ' Found in your liked songs on Deezer.' : ''} Nothing you already know.
                  </T>
                </View>
                <Button label="Play" onPress={() => play(found[0], found)} style={styles.playAll} />
              </View>
              {/* The closest gem leads, alone on its row on a large screen; the others follow two by two. */}
              <View style={styles.gems} accessibilityLabel={`${found.length} emerging artists in your vein`}>
                {found.map((t, i) => (
                  <GemCard key={t.id} track={t} queue={found} index={i} wide={i === 0} />
                ))}
              </View>
              <View style={styles.footer}>
                <Button secondary label="Dig another tunnel" onPress={() => setRound((n) => n + 1)} />
              </View>
            </>
          )}
        </View>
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
  // Centred on a large screen, at the web app's width; the room decides the columns, never a width read from the window.
  page: { width: '100%', maxWidth: 1180, alignSelf: 'center', paddingHorizontal: Spacing.three },
  // The invitation to connect: its words, and the button beside them, or under them on a phone.
  connect: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Spacing.three, marginTop: Spacing.three, padding: Spacing.three, borderRadius: 20 },
  connectText: { flexGrow: 1000, flexShrink: 1, flexBasis: 260, gap: 2 },
  connectButton: { flexGrow: 1, flexBasis: 180 },
  digging: { alignItems: 'center', gap: Spacing.three, paddingVertical: Spacing.four },
  // Mo's lamp violet, lightened for text: #A238FF on this ground holds only 4.2:1.
  step: { textAlign: 'center', color: '#C995FF' },
  // The title on the left, Play on the right; on a phone Play wraps under the title and fills the width.
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', gap: Spacing.three, paddingTop: Spacing.three, paddingBottom: Spacing.four },
  headText: { flexGrow: 1000, flexShrink: 1, flexBasis: 320, gap: Spacing.two },
  h1: { fontSize: 40, lineHeight: 44, letterSpacing: -1 },
  playAll: { flexGrow: 1, flexBasis: 160 },
  gems: { flexDirection: 'row', flexWrap: 'wrap', gap: 24 },
  footer: { paddingVertical: Spacing.five, width: '100%', maxWidth: 420, alignSelf: 'center' },
});
