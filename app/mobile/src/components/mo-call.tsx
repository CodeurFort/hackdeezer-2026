import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Path } from '@/lib/mo-call';
import { say } from '@/lib/voice';

import { MINE, MoLoop } from './mo';
import { Button, Fonts, T } from './ui';

// On the phone, Mo's live call needs ElevenLabs' native SDK, which only runs in a development build, not in Expo Go.
// Here he says his line in the Gradium voice (Eugene's lib/voice.ts; if it is unavailable, the line stays on screen),
// and the two paths are buttons. The live call is the web one (mo-call.web.tsx).

const LINE = "Hey, it's Mo, calling from down in the mine! What do you feel like digging into: something close to a song you love, or a surprise?";

export function MoCall({ onPath, onClose }: { onPath: (p: Path) => void; onClose: () => void }) {
  const [talking, setTalking] = useState(true);
  useEffect(() => {
    // Eugene's voice API: a clip that says when it is over (ended, unavailable or stopped), and how to stop it.
    const clip = say(LINE);
    clip.finished.then(() => setTalking(false));
    return () => clip.stop();
  }, []);
  return (
    <View style={styles.screen}>
      <T style={styles.name}>Mo · Keymotion</T>
      <View style={styles.face}>
        <MoLoop key={talking ? 'talk' : 'listen'} scene={talking ? 'talk' : 'listen'} label="Mo, the mole, on the phone" />
      </View>
      <T style={styles.caption}>{LINE}</T>
      <View style={styles.row}>
        <Button label="Something close" onPress={() => onPath('treasure_map')} style={styles.grow} />
        <Button label="Surprise me" onPress={() => onPath('spyglass')} style={styles.grow} />
      </View>
      <Button secondary label="Hang up" onPress={onClose} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: MINE, alignItems: 'center', justifyContent: 'center', gap: 22, padding: 24 },
  name: { fontFamily: Fonts.heading, fontSize: 20, lineHeight: 26, color: '#FDFCFE' },
  face: { width: '72%', maxWidth: 300, aspectRatio: 1, borderRadius: 999, overflow: 'hidden' },
  caption: { fontFamily: Fonts.heading, fontSize: 21, lineHeight: 28, color: '#FDFCFE', textAlign: 'center', maxWidth: 520 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, width: '100%', maxWidth: 460 },
  grow: { flexGrow: 1, flexBasis: 160 },
});
