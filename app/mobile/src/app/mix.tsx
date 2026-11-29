import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useIsFocused } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, AppState, FlatList, Platform, Pressable, StyleSheet, View, type FlatListProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { Mascot } from '@/components/mascot';
import { MoLoop, MoScene } from '@/components/mo';
import { mixForDeezer, useSaveToDeezer } from '@/components/save-to-deezer';
import { Status } from '@/components/status';
import { Button, Fonts, T } from '@/components/ui';
import { Gradients, Spacing } from '@/constants/theme';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';
import { publicPreview } from '@/lib/api';
import { formatFans, type Track } from '@/lib/deezer';
import { agentRecap, buildRecap } from '@/lib/recap';
import { bassIsAReason } from '@/lib/emerging';
import { recommendMix } from '@/lib/recommend';
import { DISCOVERY_LINE, mixPages, sharedVein, showArtistGoal } from '@/lib/signals';
import { MIN_PICKS, useStore } from '@/lib/store';
import { prepare, say } from '@/lib/voice';

type Page = ReturnType<typeof mixPages<Track>>[number] | { key: 'end'; kind: 'end' };
const viewabilityConfig = { itemVisiblePercentThreshold: 80 };
const keyOf = (tracks: Track[] = []) => tracks.map((t) => t.id).join(',');

export default function Mix() {
  const insets = useSafeAreaInsets();
  const { picks, playlist, setPlaylist, liked, plays, learned } = useStore();

  // Listening changes the next mix, not the one on screen.
  const picksKey = keyOf(picks);
  const stale = picks.length >= MIN_PICKS && picksKey !== keyOf(playlist?.seeds);
  const [tries, setTries] = useState(0);
  // A mix that came back without an emerging artist can be dug again with the same songs (Eugene, 29 November): neither
  // the engine nor the app keeps such a mix, so the second dig finds the analyses finished in the meantime.
  const [retryPicks, setRetryPicks] = useState<string | null>(null);
  const retry = () => {
    setRetryPicks(picksKey);
    setTries((n) => n + 1);
  };
  const refreshing = retryPicks === picksKey && !playlist?.tracks.some((t) => t.emerging);
  const gen = useAsync(stale || refreshing ? `mix:${picksKey}:${tries}` : null, async () => {
    const { tracks, pool, veine } = await recommendMix(picks, learned);
    if (tracks.length === 0) throw new Error('No similar artists found for these songs. Try other picks.');
    return { seeds: picks, tracks, pool, veine };
  });
  const generated = gen.data;
  useEffect(() => {
    if (generated) setPlaylist(generated);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- save each completed request once
  }, [generated]);

  const tracks = stale ? [] : (playlist?.tracks ?? []);
  const exported = mixForDeezer(playlist?.seeds ?? [], tracks);
  const deezer = useSaveToDeezer(tracks, exported.title, exported.description);
  const [bar, setBar] = useState(Infinity);
  // The recap agent takes about 20 s, so start it once listening signals have settled.
  const recapKey = JSON.stringify(buildRecap(tracks, { liked, plays }, playlist?.veine));
  useEffect(() => {
    const slides = JSON.parse(recapKey);
    if (slides.length < 3) return;
    const id = setTimeout(() => agentRecap(slides), 4000);
    return () => clearTimeout(id);
  }, [recapKey]);

  return (
    <View style={styles.screen}>
      {tracks.length > 0 ? (
        <Feed key={keyOf(tracks)} tracks={tracks} retry={retry} retrying={gen.loading} />
      ) : (
        <View style={styles.empty}>
          {gen.loading || generated ? (
            <View style={styles.digging}>
              {/* Mo, the 3D mole of the canon (docs/marque.md): on the Treasure map he sorts gems while the mix is dug. */}
              <MoScene scene="coherence" max={300} label="Mo, the mole, sorting gems of every colour into a small violet pile" />
              <T type="small" color="textSecondary" style={styles.center}>
                {picks.length === 1
                  ? `Digging for artists close to "${picks[0].title}"`
                  : `Sorting your ${picks.length} songs to find what they share`}
              </T>
            </View>
          ) : gen.error ? (
            <View style={styles.digging}>
              <Status loading={false} error={gen.error} />
              <Button label="Try again" onPress={() => setTries((n) => n + 1)} />
            </View>
          ) : (
            <T type="small" color="textSecondary" style={styles.center}>
              Pick a song in Search to build a mix.
            </T>
          )}
        </View>
      )}
      {/* The mix's own actions, over the feed: close it, keep it in Deezer, change the songs it is dug from. */}
      <View pointerEvents="box-none" style={[styles.bar, { top: insets.top + Spacing.two }]} onLayout={(e) => setBar(e.nativeEvent.layout.width)}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close mix" style={styles.back} onPress={() => router.back()}>
          <Icon name="back" size={22} />
        </Pressable>
        <View pointerEvents="box-none" style={styles.barEnd}>
          {deezer.shown && <SaveMix {...deezer} />}
          {/* The songs the mix is dug from: back on the treasure map to change them (× takes one off, the search adds one);
              "Dig" there makes the new mix. */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Edit the songs this mix is dug from"
            style={({ pressed }) => [styles.chip, pressed && styles.chipPressed]}
            onPress={() => router.push('/map')}>
            <Icon name="edit" size={18} color="#FFFFFF" />
            <T type="small" style={styles.chipText}>
              {deezer.shown && bar < ROOM_FOR_BOTH ? 'Edit' : 'Edit songs'}
            </T>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

// Close (40 px), "Save to Deezer" (148) and "Edit songs" (118) take 322 px with their gaps (measured on the web build):
// under 352 px of bar they would nearly touch, so on a 360 px phone (328 px of bar) "Edit songs" says "Edit", its pencil
// beside it.
const ROOM_FOR_BOTH = 352;

/**
 * The mix kept in the listener's Deezer account in one tap: Deezer's login first when they are not connected (Maxence's
 * account), then the playlist is written once and the pill opens it (components/save-to-deezer.tsx).
 */
function SaveMix({ link, state, busy, save }: ReturnType<typeof useSaveToDeezer>) {
  const label = link
    ? 'Open in Deezer'
    : state === 'connecting'
      ? 'Connecting…'
      : state === 'saving'
        ? 'Saving…'
        : state === 'error'
          ? 'Try again'
          : 'Save to Deezer';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={link ? 'Open this mix in Deezer' : state === 'error' ? 'Deezer did not take the playlist. Try again' : 'Save this mix to Deezer'}
      accessibilityHint={link ? 'Opens the playlist on Deezer' : 'Writes this mix as a playlist in your Deezer account'}
      accessibilityState={{ busy, disabled: busy }}
      disabled={busy}
      onPress={save}
      style={({ pressed }) => [styles.chip, styles.save, state === 'error' && styles.chipError, pressed && styles.chipPressed]}>
      {busy ? (
        <ActivityIndicator size="small" color="#FFFFFF" style={styles.chipSpinner} />
      ) : (
        <Icon name={link ? 'playlistAdded' : 'playlistAdd'} size={18} color={link ? '#C995FF' : '#FFFFFF'} />
      )}
      <T type="small" style={styles.chipText} accessibilityLiveRegion="polite">
        {label}
      </T>
    </Pressable>
  );
}

function Feed({ tracks, retry, retrying }: { tracks: Track[]; retry: () => void; retrying: boolean }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const canScroll = Platform.OS !== 'web' || focused;
  const { liked, supports, current, playing, hearing, playlist, promo, play, pauseForChapter, togglePlay, toggleLike, compareBass, progress } = useStore();
  const pages = useMemo<Page[]>(() => [...mixPages(tracks), { key: 'end', kind: 'end' }], [tracks]);
  const playingKey = current ? `t${current.id}` : '';
  const here = pages.findIndex((page) => page.key === playingKey);
  const [height, setHeight] = useState(0);
  const [at, setAt] = useState(() => Math.max(0, here));
  // On web a covered screen is not laid out and comes back scrolled to the top, so the list is rebuilt at the playing card.
  const [shown, setShown] = useState({ on: canScroll, index: at });
  if (shown.on !== canScroll) setShown({ on: canScroll, index: here >= 0 ? here : at });
  const [pausedKey, setPausedKey] = useState<string | null>(null);
  const [coverSides, setCoverSides] = useState<Record<string, number>>({});
  const list = useRef<FlatList<Page>>(null);
  const wasHere = useRef(false);
  const live = useRef({ pages, playingKey, at, focused, tracks, play, pauseForChapter });

  useEffect(() => {
    live.current = { pages, playingKey, at, focused, tracks, play, pauseForChapter };
  });

  const onViewableItemsChanged = useCallback<NonNullable<FlatListProps<Page>['onViewableItemsChanged']>>(({ viewableItems }) => {
    const index = viewableItems[0]?.index;
    if (index == null) return;
    const { pages, focused, playingKey, tracks, play, pauseForChapter } = live.current;
    const page = pages[index];
    if (!page || page.key !== viewableItems[0].key) return;
    const changed = live.current.at !== index;
    live.current.at = index;
    setAt(index);
    // Another screen is on top and may be playing something of its own.
    if (!focused || page.key === playingKey) return;
    if (page.kind !== 'track') {
      if (changed) pauseForChapter();
      return;
    }
    play(page.track, tracks, true);
  }, []);

  useEffect(() => {
    if (!canScroll) return; // the list is not there, see `shown`
    // The queue ran out on one of these cards, so show the recap card.
    const chapter = live.current.pages[live.current.at]?.kind === 'discovery';
    const to = here >= 0 ? here : !chapter && !playingKey && wasHere.current ? live.current.pages.length - 1 : -1;
    wasHere.current = here >= 0;
    if (to < 0 || to === live.current.at) return;
    // A longer animated scroll would play the cards it passes.
    list.current?.scrollToIndex({ index: to, animated: Math.abs(to - live.current.at) === 1 });
  }, [here, playingKey, canScroll]);

  const cardPadding = { paddingTop: insets.top + 48, paddingBottom: insets.bottom + 76 };
  const visible = pages[at];
  const chapterVein = sharedVein(playlist?.veine);
  const hasChapter = pages.some((page) => page.kind === 'discovery');
  const onChapter = focused && visible?.kind === 'discovery' && !playingKey;
  const narrated = useRef(false);
  const [moSpeaking, setMoSpeaking] = useState(false);
  useEffect(() => {
    if (hasChapter) prepare(DISCOVERY_LINE);
  }, [hasChapter]);
  useEffect(() => {
    if (!onChapter || narrated.current || (AppState.currentState && AppState.currentState !== 'active')) return;
    const clip = say(DISCOVERY_LINE, {
      startWithin: 1200,
      endWithin: 4500,
      onStart: () => {
        narrated.current = true;
        setMoSpeaking(true);
      },
    });
    let left = false;
    void clip.finished.then(() => { if (!left) setMoSpeaking(false); });
    return () => {
      left = true;
      clip.stop();
      setMoSpeaking(false);
    };
  }, [onChapter]);
  const position = !visible || visible.kind === 'end' ? 'End' : visible.kind === 'discovery' ? 'Discover' : `${tracks.indexOf(visible.track) + 1} / ${tracks.length}`;

  return (
    <View style={styles.screen} onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>
      <View style={StyleSheet.absoluteFill}>
        {height > 0 && shown.on && (
          <FlatList
            ref={list}
            data={pages}
            keyExtractor={(page) => page.key}
            pagingEnabled
            showsVerticalScrollIndicator={false}
            contentInsetAdjustmentBehavior="never"
            getItemLayout={(_, index) => ({ length: height, offset: height * index, index })}
            initialScrollIndex={shown.index}
            initialNumToRender={2}
            windowSize={3}
            viewabilityConfig={viewabilityConfig}
            onViewableItemsChanged={onViewableItemsChanged}
            renderItem={({ item: page, index }) => {
              if (page.kind === 'discovery') {
                return (
                  <View style={[styles.page, { height }]}>
                    <LinearGradient colors={['#31205A', theme.background]} style={StyleSheet.absoluteFill} />
                    <View style={[styles.content, styles.end, cardPadding]}>
                      <View style={styles.chapterArt}>
                        {onChapter && moSpeaking ? (
                          // On a phone, the mole to dress, flat: no 3D loop in the middle of a scrolling feed.
                          Platform.OS === 'web' ? (
                            <View style={styles.moTalk}>
                              <MoLoop scene="talk" label="Mo, the mole, talking" />
                            </View>
                          ) : (
                            <Mascot pose="telescope" size={144} label="Mo, the mole, talking" />
                          )
                        ) : (
                          <Icon name="sparkles" size={42} />
                        )}
                      </View>
                      <T type="small" style={[styles.kicker, styles.white]}>UP NEXT · EMERGING ARTISTS</T>
                      <T type="title" style={[styles.center, styles.white]}>From familiar to fresh</T>
                      <T style={[styles.center, styles.white]}>
                        {chapterVein ? `Your vein: ${chapterVein.phrase}` : 'You started with familiar sounds. Next, hear what emerging artists do with them.'}
                      </T>
                      <Button glass secondary label="Hear the discoveries" onPress={() => play(page.next, tracks, true)} />
                      <T type="small" style={styles.white}>{Platform.OS === 'web' ? 'Or scroll down to keep listening' : 'Or swipe up to keep listening'}</T>
                    </View>
                  </View>
                );
              }
              if (page.kind === 'end') {
                const emerging = tracks.filter((t) => t.emerging);
                return (
                  <View style={[styles.page, { height }]}>
                    <LinearGradient colors={Gradients.flow} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
                    <View style={[styles.content, styles.end, cardPadding]}>
                      <View style={styles.mosaic}>
                        {emerging.slice(0, 4).map((t) => (
                          <Image key={t.id} source={t.album.cover_medium} style={styles.tile} transition={200} />
                        ))}
                      </View>
                      <T type="title" style={styles.white}>{emerging.length ? "That's your mix" : 'No discoveries yet'}</T>
                      <T style={[styles.center, styles.white, { opacity: 0.9 }]}>
                        {emerging.length
                          ? `${emerging.length} emerging artists in this mix. Revisit your discoveries.`
                          : 'Mo couldn’t find emerging artists this time. Try digging again with the same songs.'}
                      </T>
                      {emerging.length ? (
                        <Button glass secondary label="Watch the recap" onPress={() => router.push('/recap')} style={{ alignSelf: 'stretch' }} />
                      ) : (
                        <Button glass secondary label={retrying ? 'Digging…' : 'Dig again'} onPress={retry} disabled={retrying} style={{ alignSelf: 'stretch' }} />
                      )}
                    </View>
                  </View>
                );
              }
              const { track } = page;
              const { artist } = track;
              const active = page.key === playingKey;
              const comparing = active && hearing;
              const bassReason = !publicPreview && bassIsAReason(track);
              const showGoal = showArtistGoal(track.emerging, liked[track.id], !!supports[artist.id]);
              // On one of the listener's own songs: what it shares with the others, in the engine's words.
              const vein = (playlist?.veine ?? []).filter((v) => v.phrase && v.chez.includes(track.id)).slice(0, 2).map((v) => v.phrase[0].toUpperCase() + v.phrase.slice(1));
              const mine = playlist?.seeds.find((s) => s.id === track.viaId) ?? playlist?.seeds[0];
              const side = coverSides[page.key] ?? 0;
              return (
                <View style={[styles.page, { height, backgroundColor: theme.background }]}>
                  {/* Keep playback and the other buttons separate for screen readers. */}
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={active && promo ? 'Skip message' : active && playing ? 'Pause' : `Play ${track.title}`}
                    style={StyleSheet.absoluteFill}
                    onPress={() => {
                      if (active) {
                        togglePlay();
                        setPausedKey(playing ? page.key : null);
                      } else play(track, tracks, true);
                    }}
                  />
                  <View pointerEvents="box-none" style={[styles.content, cardPadding]}>
                    <View
                      pointerEvents="none"
                      style={styles.coverSlot}
                      onLayout={(e) => {
                        const { width, height } = e.nativeEvent.layout;
                        const side = Math.min(width, height);
                        setCoverSides((sizes) => sizes[page.key] === side ? sizes : { ...sizes, [page.key]: side });
                      }}>
                      <Image source={track.album.cover_xl} style={{ width: side, height: side, borderRadius: 16 }} transition={200} />
                      {pausedKey === page.key && !playing && !hearing && (
                        <View style={styles.playIcon}><Icon name="play" size={36} /></View>
                      )}
                    </View>
                    <View pointerEvents="box-none" style={styles.titleRow}>
                      <View pointerEvents="none" style={{ flex: 1 }}>
                        <T type="small" color={track.emerging ? 'accent' : 'textSecondary'} style={styles.kicker}>
                          {track.emerging ? `EMERGING · ${formatFans(artist.nb_fan)} FANS` : 'A NAME YOU KNOW'}
                        </T>
                        <T type="title" numberOfLines={1}>{track.title}</T>
                        <T color="textSecondary" numberOfLines={1}>{artist.name}</T>
                      </View>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={liked[track.id] ? 'Unlike' : 'Like'}
                        hitSlop={16}
                        onPress={() => toggleLike(track)}>
                        <Icon name={liked[track.id] ? 'heartFill' : 'heart'} size={32} color={liked[track.id] ? theme.accent : undefined} />
                      </Pressable>
                    </View>
                    {(track.raisons?.[0] || comparing || vein.length > 0 || (active && promo)) && (
                      <View pointerEvents="none" style={styles.panel}>
                        <T type="small" color="textSecondary">
                          {active && promo ? 'FROM MO' : comparing ? 'COMPARING THE BASS' : track.raisons?.[0] ? 'WHY THIS TRACK' : 'YOUR VEIN'}
                        </T>
                        <T numberOfLines={2}>
                          {active && promo ? promo.text : comparing === 'yours' && mine
                            ? `Now: the bass of your pick, "${mine.title}"`
                            : comparing ? `Now: the bass of "${track.title}"`
                            : track.raisons?.[0] ? track.raisons.join(' ') : vein.join('. ')}
                        </T>
                      </View>
                    )}
                    {track.emerging && (bassReason || comparing || showGoal) && (
                      <View pointerEvents="box-none" style={styles.actions}>
                        {/* Only when the bass is one of Mo's reasons for this track ("a bass line that moves like yours"): then
                            hearing both bass lines shows it. Shown on every discovery, it was a button for nothing. */}
                        {(bassReason || comparing) && (
                          <Button
                            glass secondary
                            label={comparing ? 'Stop' : 'Compare bass'}
                            style={{ flex: 1 }}
                            onPress={() => {
                              if (comparing) togglePlay();
                              else compareBass(track);
                              setPausedKey(page.key);
                            }}
                          />
                        )}
                        {showGoal && (
                          <Pressable
                            accessibilityRole="link"
                            style={styles.goalLink}
                            onPress={() => router.push(`/artist/${artist.id}`)}>
                            <T type="small" color="textSecondary">View artist goal</T>
                          </Pressable>
                        )}
                      </View>
                    )}
                    <View pointerEvents="none" style={styles.progress}>
                      {active && <TrackProgress progress={progress} color={theme.text} />}
                    </View>
                    {index === 0 && (
                      <View pointerEvents="none">
                        <T type="small" color="textSecondary" style={styles.center}>{Platform.OS === 'web' ? 'Scroll down for the next track' : 'Swipe up for the next track'}</T>
                      </View>
                    )}
                  </View>
                </View>
              );
            }}
          />
        )}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Open the track list"
        style={[styles.pill, { bottom: insets.bottom + 12, backgroundColor: theme.backgroundSelected }]}
        onPress={() => router.push('/playlist')}>
        <Icon name="list" size={20} />
        <T type="small" style={{ fontFamily: Fonts.strong }}>Your mix</T>
        <T type="small" color="textSecondary">{position}</T>
        <Icon name="up" size={18} color={theme.textSecondary} />
      </Pressable>
    </View>
  );
}

function TrackProgress({ progress, color }: { progress: () => { time: number; duration: number }; color: string }) {
  const [percent, setPercent] = useState(0);
  useEffect(() => {
    const id = setInterval(() => {
      const { time, duration } = progress();
      setPercent(duration > 0 ? Math.min(100, (time / duration) * 100) : 0);
    }, 250);
    return () => clearInterval(id);
  }, [progress]);
  return <View style={[styles.progressFill, { backgroundColor: color, width: `${percent}%` }]} />;
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  empty: { flex: 1, justifyContent: 'center', paddingHorizontal: Spacing.four },
  digging: { alignItems: 'center', gap: Spacing.three },
  bar: { position: 'absolute', left: Spacing.three, right: Spacing.three, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.two },
  barEnd: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  back: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center' },
  chip: { height: 40, borderRadius: 20, paddingLeft: 12, paddingRight: 14, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(0,0,0,0.35)', borderWidth: 1, borderColor: 'transparent' },
  chipPressed: { opacity: 0.7 },
  // As wide as "Save to Deezer" (147 px measured), whatever it says: the pill does not jump while it connects and saves.
  save: { minWidth: 148, justifyContent: 'center' },
  // The pink of the app's flow gradient: the playlist was not written.
  chipError: { borderColor: Gradients.flow[0] },
  chipSpinner: { width: 18, height: 18 },
  chipText: { color: '#FFFFFF', fontFamily: Fonts.strong },
  pill: { position: 'absolute', alignSelf: 'center', height: 48, borderRadius: 24, overflow: 'hidden', paddingHorizontal: Spacing.three, flexDirection: 'row', alignItems: 'center', gap: 10 },
  page: { overflow: 'hidden' },
  // On a computer the page is one column (640 px) with the cover and its words together; on a phone, the whole width.
  content: { flex: 1, width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: Spacing.four, gap: 12 },
  coverSlot: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  playIcon: { position: 'absolute', width: 72, height: 72, borderRadius: 36, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center' },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  kicker: { fontSize: 10, fontFamily: Fonts.strong, letterSpacing: 0.5 },
  panel: { backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 16, padding: 12, gap: Spacing.one },
  actions: { flexDirection: 'row', gap: Spacing.two },
  progress: { height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.15)' },
  progressFill: { height: 3, borderRadius: 2 },
  center: { textAlign: 'center' },
  goalLink: { minHeight: 44, paddingHorizontal: Spacing.two, justifyContent: 'center' },
  end: { justifyContent: 'center', alignItems: 'center', gap: Spacing.three },
  chapterArt: { height: 144, alignItems: 'center', justifyContent: 'center' },
  // Mo talking, only while he says his line (Eugene's rule), in a round window onto his mine.
  moTalk: { width: 144, height: 144, borderRadius: 72, overflow: 'hidden' },
  mosaic: { width: 200, height: 200, borderRadius: 12, overflow: 'hidden', flexDirection: 'row', flexWrap: 'wrap' },
  tile: { width: 100, height: 100 },
  white: { color: '#FFFFFF' },
});