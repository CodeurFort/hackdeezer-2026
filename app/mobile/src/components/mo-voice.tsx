import { setAudioModeAsync } from 'expo-audio';
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView as WebViewTyped, type WebViewMessageEvent } from 'react-native-webview';

import type { PlaybackAlignment } from '@/lib/mo-mouth';

import { MO_VOICE_BASE, MO_VOICE_PAGE } from './mo-voice-page';

// Mo's live line on a phone. ElevenLabs' native SDK needs native code (a development build), which an iPhone without an
// Apple Developer account cannot install; Expo Go does have a web view. So the call runs ElevenLabs' browser client in
// an invisible web view (mo-voice-page.ts), and this module gives the call screen the same few controls as the React
// SDK does in the browser (mo-voice.web.tsx): one call screen everywhere (mo-call.tsx).

type Status = 'disconnected' | 'connecting' | 'connected' | 'disconnecting';
type Handlers = {
  onConnect?: () => void;
  onDisconnect?: () => void;
  /** 'mic' (the microphone was refused), 'client' (ElevenLabs' client could not load: no internet), or what went wrong. */
  onError?: (message: string) => void;
  onMessage?: (m: { message: string; source: 'ai' | 'user' }) => void;
  onAudioAlignmentPlayback?: (m: { alignment: PlaybackAlignment; startedAt?: number }) => void;
};
type Tools = Record<string, (params: Record<string, unknown>) => unknown>;
type Session = { signedUrl: string; connectionType?: 'websocket'; dynamicVariables?: Record<string, string | number | boolean>; clientTools?: Tools };
type Controls = {
  startSession: (session: Session) => Promise<void>;
  endSession: () => void;
  setMuted: (muted: boolean) => void;
  sendUserMessage: (text: string) => void;
  getInputVolume: () => number;
  getOutputVolume: () => number;
};
type Conversation = Controls & { status: Status; isSpeaking: boolean; isMuted: boolean };
type Message = { type?: string; [key: string]: unknown };

// react-native-webview 14 declares its component with props `WebViewProps & P`, P defaulting to undefined, which
// TypeScript reduces to never: with P given as object, the props are the real ones (nothing changes at run time).
const WebView = WebViewTyped<object>;

const LineContext = createContext<{ conversation: Conversation; listen: (handlers: Handlers) => void } | null>(null);

/** The microphone is asked for by the page itself when the call starts (a refusal comes back as the error 'mic'). */
export async function askMicrophone() {}

export function ConversationProvider({ children }: { children: ReactNode }) {
  const web = useRef<InstanceType<typeof WebView>>(null);
  const handlers = useRef<Handlers>({});
  const tools = useRef<Tools>({});
  const level = useRef({ input: 0, output: 0 });
  const [status, setStatus] = useState<Status>('disconnected');
  const [isSpeaking, setSpeaking] = useState(false);
  const [isMuted, setMutedState] = useState(false);
  // Opened once the page has ElevenLabs' client, or knows it cannot have it.
  const [ready] = useState(() => {
    let open: (client: boolean) => void = () => {};
    const loaded = new Promise<boolean>((resolve) => (open = resolve));
    return { loaded, open };
  });

  const [controls] = useState<Controls>(() => {
    const run = (code: string) => web.current?.injectJavaScript(`${code};true;`);
    return {
      startSession: async ({ signedUrl, dynamicVariables, clientTools }) => {
        tools.current = clientTools ?? {};
        setStatus('connecting');
        const client = await Promise.race([ready.loaded, new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 15000))]);
        if (!client) {
          setStatus('disconnected');
          handlers.current.onError?.('client');
          return;
        }
        run(`window.__moStart(${JSON.stringify({ signedUrl, dynamicVariables, tools: Object.keys(clientTools ?? {}) })})`);
      },
      endSession: () => run('window.__moEnd()'),
      setMuted: (muted) => {
        run(`window.__moMute(${muted ? 'true' : 'false'})`);
        setMutedState(muted);
      },
      sendUserMessage: (text) => run(`window.__moSend(${JSON.stringify(text)})`),
      getInputVolume: () => level.current.input,
      getOutputVolume: () => level.current.output,
    };
  });

  const onMessage = async (event: WebViewMessageEvent) => {
    let m: Message;
    try {
      m = JSON.parse(event.nativeEvent.data);
    } catch {
      return;
    }
    switch (m.type) {
      case 'ready':
        return ready.open(m.client === true);
      case 'status':
        return setStatus(m.status as Status);
      case 'connect':
        return handlers.current.onConnect?.();
      case 'disconnect':
        level.current = { input: 0, output: 0 };
        setSpeaking(false);
        setStatus('disconnected');
        return handlers.current.onDisconnect?.();
      case 'mode':
        return setSpeaking(m.speaking === true);
      case 'message':
        return handlers.current.onMessage?.({ message: String(m.message ?? ''), source: m.source === 'ai' ? 'ai' : 'user' });
      case 'alignment':
        if (m.alignment && typeof m.alignment === 'object' && typeof m.startedAt === 'number') {
          handlers.current.onAudioAlignmentPlayback?.({ alignment: m.alignment as PlaybackAlignment, startedAt: m.startedAt });
        }
        return;
      case 'error':
        return handlers.current.onError?.(String(m.message ?? ''));
      case 'volume':
        level.current = { input: Number(m.input) || 0, output: Number(m.output) || 0 };
        return;
      case 'tool': {
        // Mo asked the app to act: the answer goes back to him, so he says what actually happened.
        const tool = tools.current[String(m.name)];
        let result: unknown;
        try {
          result = tool ? await tool((m.params as Record<string, unknown>) ?? {}) : `The app has no ${String(m.name)}.`;
        } catch (e) {
          result = `The app could not do it: ${(e as Error).message}`;
        }
        web.current?.injectJavaScript(`window.__moToolResult(${JSON.stringify(m.id)}, ${JSON.stringify(result ?? null)});true;`);
        return;
      }
    }
  };

  // During the call the app records as well as plays, out of the loudspeaker (expo-audio routes a recording session
  // there unless asked for the earpiece); afterwards it plays only, as the player set it (lib/store.tsx).
  useEffect(() => {
    setAudioModeAsync({ playsInSilentMode: true, allowsRecording: true, shouldRouteThroughEarpiece: false }).catch(() => {});
    return () => {
      setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false }).catch(() => {});
    };
  }, []);

  const [listen] = useState(() => (next: Handlers) => {
    handlers.current = next;
  });
  const value = useMemo(() => ({ conversation: { ...controls, status, isSpeaking, isMuted }, listen }), [controls, status, isSpeaking, isMuted, listen]);
  return (
    <LineContext.Provider value={value}>
      {children}
      {/* The line itself, out of sight: it plays Mo's voice and listens through the microphone. */}
      <View pointerEvents="none" style={styles.line}>
        <WebView
          ref={web}
          source={{ html: MO_VOICE_PAGE, baseUrl: MO_VOICE_BASE }}
          originWhitelist={['*']}
          onMessage={onMessage}
          mediaPlaybackRequiresUserAction={false}
          allowsInlineMediaPlayback
          mediaCapturePermissionGrantType="grant"
          webviewDebuggingEnabled={__DEV__}
          onContentProcessDidTerminate={() => handlers.current.onError?.('dropped')}
        />
      </View>
    </LineContext.Provider>
  );
}

/** The call's controls and state, as the React SDK gives them in the browser; the latest handlers are the ones called. */
export function useConversation(options: Handlers): Conversation {
  const line = useContext(LineContext);
  if (!line) throw new Error('useConversation needs a ConversationProvider');
  useEffect(() => {
    line.listen(options);
  });
  return line.conversation;
}

const styles = StyleSheet.create({
  line: { position: 'absolute', width: 1, height: 1, opacity: 0, overflow: 'hidden' },
});
