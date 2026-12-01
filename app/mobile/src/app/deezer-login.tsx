import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { WebView as WebViewTyped, type WebViewNavigation } from 'react-native-webview';

import { Button, T } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { setSession } from '@/lib/account';
import { loginDone } from '@/lib/deezer-login';
import { readReturn, type DeezerReturn } from '@/lib/deezer-return';

// Deezer's login on a phone (lib/account.ts, connectDeezer): Deezer's own page, in the app's web view. Its way back to
// localhost:3000 (the address the team's Deezer app knows) is caught and never loaded; its code goes to the engine on
// the Mac, over the Wi-Fi (POST /compte/rappel-appli), which keeps the login under a session this phone then uses.

// react-native-webview 14 types its props as never unless given its parameter (see components/mo-voice.tsx).
const WebView = WebViewTyped<object>;
const ENGINE = process.env.EXPO_PUBLIC_ENGINE_URL;
type Start = { session: string; url: string; retour: string };

export default function DeezerLogin() {
  const theme = useTheme();
  const [start, setStart] = useState<Start | null>(null);
  const [problem, setProblem] = useState('');
  const [connecting, setConnecting] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const caught = useRef(false);
  const ended = useRef(false);

  const end = (ok: boolean) => {
    if (ended.current) return;
    ended.current = true;
    loginDone(ok);
    if (router.canGoBack()) router.back();
  };
  // Closed by a swipe before the end: not logged in.
  useEffect(
    () => () => {
      if (!ended.current) {
        ended.current = true;
        loginDone(false);
      }
    },
    [],
  );

  // A fresh session and Deezer's login address, from the engine on the Mac.
  useEffect(() => {
    let alive = true;
    caught.current = false;
    fetch(`${ENGINE}/compte/connexion-appli`)
      .then((r) => r.json())
      .then((d) => {
        if (!alive) return;
        if (typeof d?.url === 'string' && typeof d?.session === 'string' && typeof d?.retour === 'string') setStart(d);
        else setProblem('Deezer’s login is not set up on this engine.');
      })
      .catch(() => alive && setProblem('The Keymotion engine cannot be reached. Check the phone is on the same Wi-Fi as the Mac.'));
    return () => {
      alive = false;
    };
  }, [attempt]);

  const finish = async (back: DeezerReturn) => {
    if (!start || caught.current) return;
    caught.current = true;
    if ('error' in back) return setProblem('Deezer did not log you in.');
    setConnecting(true);
    try {
      const res = await fetch(`${ENGINE}/compte/rappel-appli`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Keymotion-Session': start.session },
        body: JSON.stringify({ code: back.code, etat: back.etat }),
      });
      if (!res.ok) throw new Error(String(res.status));
      await setSession(start.session);
      end(true);
    } catch {
      setConnecting(false);
      setProblem('Deezer did not take the login. Try again.');
    }
  };
  const watch = (url: string) => {
    const back = start ? readReturn(url, start.retour) : null;
    if (back) void finish(back);
    return !back;
  };

  const again = () => {
    setProblem('');
    setStart(null);
    setAttempt((n) => n + 1);
  };

  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      {problem ? (
        <View style={styles.center}>
          <T type="heading" style={styles.text}>
            {problem}
          </T>
          <Button label="Try again" onPress={again} style={styles.button} />
          <Button secondary label="Not now" onPress={() => end(false)} style={styles.button} />
        </View>
      ) : !start ? (
        <View style={styles.center}>
          <ActivityIndicator color={theme.accent} />
          <T color="textSecondary">Opening Deezer…</T>
        </View>
      ) : (
        <>
          <WebView
            key={start.session}
            source={{ uri: start.url }}
            originWhitelist={['*']}
            setSupportMultipleWindows={false}
            onShouldStartLoadWithRequest={(req) => watch(req.url)}
            onNavigationStateChange={(nav: WebViewNavigation) => void watch(nav.url)}
            style={{ backgroundColor: theme.background }}
          />
          {connecting && (
            <View style={[styles.cover, { backgroundColor: theme.background }]}>
              <ActivityIndicator color={theme.accent} />
              <T color="textSecondary">Connecting to Deezer…</T>
            </View>
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.three, padding: Spacing.four },
  text: { textAlign: 'center', maxWidth: 360 },
  button: { alignSelf: 'stretch', maxWidth: 360, width: '100%' },
  cover: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', gap: Spacing.two },
});
