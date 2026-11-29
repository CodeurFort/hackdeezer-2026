// The page that carries Mo's live line on a phone (components/mo-voice.tsx). Expo Go cannot load ElevenLabs' native
// SDK, but it has a web view: this page runs ElevenLabs' own browser client there, with the microphone, and tells the
// app what happens (status, who speaks, what is said, the voices' levels, Mo's tool calls), as JSON messages.
//
// The client is the very file installed with @elevenlabs/react (node_modules/@elevenlabs/client/dist/lib.iife.js,
// 1.38.0), fetched from jsDelivr, or unpkg if jsDelivr does not answer, and refused unless its SHA-384 matches that file
// (computed from it on 29 November: `openssl dgst -sha384 -binary lib.iife.js | openssl base64 -A`). The page is loaded
// with an https base address (mo-voice.tsx), so the web view counts it as secure and lets it ask for the microphone.

const CLIENT = '@elevenlabs/client@1.38.0/dist/lib.iife.js';
const INTEGRITY = 'sha384-+PQxWysyJwneDTIqR+wkVLvA0z/AwkUQBlyFB7oPv/MU4d9L+U68XU5W/+dFCu5s';
const SOURCES = [`https://cdn.jsdelivr.net/npm/${CLIENT}`, `https://unpkg.com/${CLIENT}`];

const SCRIPT = `
(function () {
  var SOURCES = ${JSON.stringify(SOURCES)};
  var INTEGRITY = ${JSON.stringify(INTEGRITY)};
  function post(m) { window.ReactNativeWebView.postMessage(JSON.stringify(m)); }
  var conv = null, beat = 0, waiting = {}, next = 0;

  // Mo's answer to a tool call comes back from the app with the call's number.
  window.__moToolResult = function (id, result) {
    var done = waiting[id];
    delete waiting[id];
    if (done) done(result === null ? undefined : result);
  };

  window.__moStart = async function (o) {
    try {
      if (!window.ElevenLabsClient) throw new Error('client');
      var clientTools = {};
      (o.tools || []).forEach(function (name) {
        clientTools[name] = function (params) {
          return new Promise(function (resolve) {
            var id = String(++next);
            waiting[id] = resolve;
            post({ type: 'tool', id: id, name: name, params: params || {} });
          });
        };
      });
      conv = await window.ElevenLabsClient.Conversation.startSession({
        signedUrl: o.signedUrl,
        connectionType: 'websocket',
        dynamicVariables: o.dynamicVariables,
        clientTools: clientTools,
        onConnect: function () { post({ type: 'connect' }); },
        onDisconnect: function () { clearInterval(beat); post({ type: 'disconnect' }); },
        onError: function (message) { post({ type: 'error', message: String(message) }); },
        onMessage: function (p) { post({ type: 'message', message: p.message, source: p.source }); },
        onAudioAlignmentPlayback: function (p) {
          post({ type: 'alignment', alignment: p.alignment, startedAt: Date.now() });
        },
        onModeChange: function (p) { post({ type: 'mode', speaking: p.mode === 'speaking' }); },
        onStatusChange: function (p) { post({ type: 'status', status: p.status }); }
      });
      // The voices' levels, for the ring that breathes with whoever speaks: twenty times a second.
      beat = setInterval(function () {
        if (conv) post({ type: 'volume', input: conv.getInputVolume(), output: conv.getOutputVolume() });
      }, 50);
    } catch (e) {
      var text = String((e && ((e.name || '') + ' ' + (e.message || ''))) || e);
      post({ type: 'error', message: /NotAllowed|Permission|denied|mediaDevices|getUserMedia/i.test(text) ? 'mic' : text.trim() });
      post({ type: 'status', status: 'disconnected' });
    }
  };
  window.__moEnd = function () {
    clearInterval(beat);
    if (conv) conv.endSession();
    conv = null;
  };
  window.__moMute = function (muted) { if (conv) conv.setMicMuted(!!muted); };
  window.__moSend = function (text) { if (conv) conv.sendUserMessage(String(text)); };

  // The client, from the first source that answers with the right file.
  function load(i) {
    if (i >= SOURCES.length) return post({ type: 'ready', client: false });
    var s = document.createElement('script');
    s.src = SOURCES[i];
    s.integrity = INTEGRITY;
    s.crossOrigin = 'anonymous';
    s.onload = function () { post({ type: 'ready', client: !!window.ElevenLabsClient }); };
    s.onerror = function () { load(i + 1); };
    document.head.appendChild(s);
  }
  load(0);
})();
`;

export const MO_VOICE_PAGE = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><script>${SCRIPT}</script></body></html>`;

/** The page's address: https, so the web view treats it as a secure page (the microphone needs one). Nothing is served there. */
export const MO_VOICE_BASE = 'https://localhost/';
