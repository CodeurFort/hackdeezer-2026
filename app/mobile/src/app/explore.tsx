import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';

import { GemCard } from '@/components/gem-card';
import { MiniPlayer } from '@/components/mini-player';
import { MoScene } from '@/components/mo';
import { SaveToDeezer } from '@/components/save-to-deezer';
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

/**
 * The Spyglass: Mo looks through the songs the listener liked on Deezer, finds their vein, and digs a tunnel to
 * artists they have never heard (docs/marque.md). It starts from the Deezer account (Maxence's login): without it,
 * Mo digs from what was done in the app only when the listener asks, and the screen says which songs those are.
 */
export default function Explore() {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  // Leave room for the 220 dp art, 320 dp text, and the gap and page gutters.
  const narrow = width < 640;
  const { kept, liked, plays, picks, learned, play } = useStore();
  const [round, setRound] = useState(0);
  const [fromApp, setFromApp] = useState(false);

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
  const connect = () =>
    connectDeezer().then(
      (ok) => {
        if (!ok) return;
        setDeezer('connected');
        setFromApp(false);
      },
      () => {},
    );

  // What the listener loved in the app, the most telling first: what they added, liked, heard to the end, then their picks.
  const finished = Object.entries(plays)
    .filter(([, p]) => p === 'finished')
    .map(([id]) => Number(id));
  const loved = [...new Set([...kept.map((t) => t.id), ...Object.keys(liked).map(Number), ...finished, ...picks.map((t) => t.id)])];
  // Said in words, so the listener knows where these songs come from.
  const sources = [
    picks.length > 0 && `${picks.length} picked on the map`,
    Object.keys(liked).length > 0 && `${Object.keys(liked).length} liked`,
    kept.length > 0 && `${kept.length} added to your playlist`,
    finished.length > 0 && `${finished.length} played to the end`,
  ]
    .filter(Boolean)
    .join(', ');
  // An engine started without Deezer's key cannot log in: then the app's own songs are the only way.
  const appDig = (fromApp || deezer === 'unset') && loved.length > 0;

  const key = deezer === 'checking' ? null : fromDeezer ? `spyglass:${round}` : appDig ? `explore:${loved.join(',')}:${round}` : null;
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
  const names = found.map((t) => t.artist.name.trim()).join(', ');

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ paddingBottom: 140 }}>
        <View style={styles.page}>
          {/* The door: the Deezer account first; the app's own songs only when asked for, and named. */}
          {deezer !== 'checking' && !fromDeezer && !appDig && (
            <View style={[styles.gate, narrow && styles.gateStacked]}>
              {/* The Spyglass's tool, drawn like Mo; Mo himself digs below once the tunnel starts. */}
              <View style={styles.pose}>
                <Image source={require('../../assets/paths/spyglass.webp')} style={styles.poseArt} contentFit="contain" accessibilityLabel="A brass spyglass" />
              </View>
              <View style={[styles.gateText, narrow && styles.gateTextStacked]}>
                {/* Where Deezer cannot be reached (a phone, until its HTTPS login is set), the songs loved here stand in for
                    the Deezer likes, and the screen says so. */}
                <T type="title" style={!narrow && styles.gateTitle}>
                  {deezer === 'unset' ? 'Look through the songs you love' : 'Look through your Deezer likes'}
                </T>
                <T color="textSecondary">
                  Mo reads the songs you {deezer === 'unset' ? 'love here' : 'liked on Deezer'}, finds the ones that hold together, your
                  vein, and digs wide from there: 5 emerging artists, and nothing you already know.
                </T>
                {deezer === 'off' && <Button label="Connect Deezer" onPress={connect} style={narrow ? styles.gateButtonStacked : styles.gateButton} />}
                {deezer === 'unset' && loved.length === 0 && (
                  <View style={styles.orApp}>
                    <T type="small" color="textSecondary">
                      Like a few songs, or put one on the Treasure map: Mo digs from there.
                    </T>
                    <Button label="Open the Treasure map" onPress={() => router.push('/map')} style={narrow ? styles.gateButtonStacked : styles.gateButton} />
                  </View>
                )}
                {loved.length > 0 && (
                  <View style={styles.orApp}>
                    <T type="small" color="textSecondary">
                      Or Mo digs from what you did here: {sources}.
                    </T>
                    <Button
                      secondary
                      label={loved.length === 1 ? 'Dig from that song' : `Dig from these ${loved.length} songs`}
                      onPress={() => setFromApp(true)}
                      style={narrow ? styles.gateButtonStacked : styles.gateButton}
                    />
                  </View>
                )}
              </View>
            </View>
          )}
          {/* Digging from the app's songs while Deezer could be connected: the way to the listener's own likes stays open. */}
          {appDig && deezer === 'off' && !dig.loading && (
            <View style={[styles.connect, { backgroundColor: theme.backgroundElement }]}>
              <View style={styles.connectText}>
                <T style={{ fontFamily: Fonts.strong }}>Dig from your Deezer likes</T>
                <T type="small" color="textSecondary">
                  Connect Deezer and Mo digs from the songs you liked there.
                </T>
              </View>
              <Button secondary label="Connect Deezer" onPress={connect} style={styles.connectButton} />
            </View>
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
                    {fromDeezer
                      ? `From your liked songs on Deezer${dig.data?.vein ? `, along your vein: ${dig.data.vein}` : ''}.`
                      : `From the songs you ${picks.length ? 'picked, ' : ''}liked or played to the end here.`}{' '}
                    Nothing you already know.
                  </T>
                </View>
                <Button label="Play" onPress={() => play(found[0], found)} style={styles.action} />
                <SaveToDeezer
                  tracks={found}
                  title="Keymotion: what Mo found"
                  description={`Five emerging artists Mo, the mole, found under the style of the songs you love: ${names}.`}
                  style={styles.action}
                />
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
  // Centred on a large screen, at the web app's width.
  page: { width: '100%', maxWidth: 1180, alignSelf: 'center', paddingHorizontal: Spacing.three },
  // Mo at his spyglass beside the words on a large screen, above them on a phone.
  gate: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.five, paddingVertical: Spacing.five },
  gateStacked: { flexDirection: 'column', gap: Spacing.three, paddingVertical: Spacing.three },
  // On white, as on the home's path cards.
  pose: { width: 220, height: 220, borderRadius: 28, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  poseArt: { width: 184, height: 184 },
  // 560 px and 36 px: the title holds on one line beside Mo on a computer (measured about 20 px a character).
  gateText: { flexGrow: 1, flexShrink: 1, flexBasis: 320, maxWidth: 560, gap: Spacing.three },
  gateTextStacked: { width: '100%', flexGrow: 0, flexBasis: 'auto' },
  gateTitle: { fontSize: 36, lineHeight: 40, letterSpacing: -0.9 },
  gateButton: { alignSelf: 'flex-start', minWidth: 220 },
  gateButtonStacked: { alignSelf: 'stretch' },
  orApp: { gap: Spacing.two, marginTop: Spacing.two, paddingTop: Spacing.three, borderTopWidth: 1, borderTopColor: '#2A2234' },
  // The invitation to connect: its words, and the button beside them, or under them on a phone.
  connect: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Spacing.three, marginTop: Spacing.three, padding: Spacing.three, borderRadius: 20 },
  connectText: { flexGrow: 1000, flexShrink: 1, flexBasis: 260, gap: 2 },
  connectButton: { flexGrow: 1, flexBasis: 180 },
  digging: { alignItems: 'center', gap: Spacing.three, paddingVertical: Spacing.four },
  // Mo's lamp violet, lightened for text: #A238FF on this ground holds only 4.2:1.
  step: { textAlign: 'center', color: '#C995FF' },
  // The title on the left, Play and Save on the right; on a phone they wrap under the title and share the width.
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', gap: Spacing.three, paddingTop: Spacing.three, paddingBottom: Spacing.four },
  headText: { flexGrow: 1000, flexShrink: 1, flexBasis: 320, gap: Spacing.two },
  h1: { fontSize: 40, lineHeight: 44, letterSpacing: -1 },
  // 200 px: room for "Save to Deezer" on one line.
  action: { flexGrow: 1, flexBasis: 200 },
  gems: { flexDirection: 'row', flexWrap: 'wrap', gap: 24 },
  footer: { paddingVertical: Spacing.five, width: '100%', maxWidth: 420, alignSelf: 'center' },
});
