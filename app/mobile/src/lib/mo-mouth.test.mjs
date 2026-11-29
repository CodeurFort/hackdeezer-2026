import assert from 'node:assert/strict';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

import { MO_VOICE_PAGE } from '../components/mo-voice-page.ts';
import { mouthAt } from './mo-mouth.ts';

const alignment = { chars: ['m', 'a', 'o'], char_start_times_ms: [0, 50, 120], char_durations_ms: [50, 50, 50] };
const chunk = { startedAt: 1000, alignment };

test('playback level selects all four frames without alignment and silence overrides any cue', () => {
  assert.deepEqual([0, 0.1, 0.21, 0.4, NaN].map((level) => mouthAt(level, 0, null)), ['closed', 'small', 'medium', 'wide', 'closed']);
  assert.equal(mouthAt(0, 1075, chunk), 'closed');
});

test('aligned shapes use the chunk playback clock; gaps, stale cues and tags fall back to volume', () => {
  assert.equal(mouthAt(0.24, 1030, chunk), 'closed');
  assert.equal(mouthAt(0.24, 1075, chunk), 'wide');
  assert.equal(mouthAt(0.24, 1125, chunk), 'small');
  for (const now of [950, 1110, 1170, 2000]) assert.equal(mouthAt(0.24, now, chunk), 'medium');
  assert.equal(mouthAt(0.24, 1030, { ...chunk, alignment: { ...alignment, chars: ['m', '[murmurs]', 'a'] } }), 'medium');
  assert.equal(mouthAt(0.24, 1030, { ...chunk, alignment: {} }), 'medium');
});

test('the phone page timestamps the playback callback and still sends the measured volume', async () => {
  const messages = [];
  let options, sample;
  const window = {
    ReactNativeWebView: { postMessage: (m) => messages.push(JSON.parse(m)) },
    ElevenLabsClient: { Conversation: { startSession: async (next) => {
      options = next;
      return { getInputVolume: () => 0.1, getOutputVolume: () => 0.3 };
    } } },
  };
  runInNewContext(MO_VOICE_PAGE.match(/<script>([\s\S]*)<\/script>/)[1], {
    window, Date: { now: () => 1000 },
    document: { createElement: () => ({}), head: { appendChild() {} } },
    setInterval: (tick) => { sample = tick; },
  });
  await window.__moStart({});
  assert.equal(options.onAudioAlignment, undefined, 'arrival time is not playback time');
  options.onAudioAlignmentPlayback({ alignment });
  sample();
  assert.deepEqual(messages, [
    { type: 'alignment', alignment, startedAt: 1000 },
    { type: 'volume', input: 0.1, output: 0.3 },
  ]);
});