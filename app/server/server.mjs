// Keymotion media server: the two things the phone cannot do itself.
//   GET /voice?text=...  a sentence spoken by Gradium (the API key stays here)
//   GET /bass?id=...     8 seconds of a Deezer preview with only its bass line, raised one octave
// Every result is kept on disk, so a sentence or a track is only ever made once.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';

const PORT = process.env.PORT ?? 8080;
const DATA = process.env.DATA_DIR ?? './data';
const TOKEN = process.env.API_TOKEN; // when set, every request must carry ?k=<token>
const VOICE_ID = process.env.GRADIUM_VOICE_ID ?? 'POBHtemksfWQbng0'; // Garrett: low, calm American voice
const MAX_CHARS = 600;

const inFlight = new Map();

/** Returns the file for `key`, making it with `make` the first time. Concurrent requests share one `make`. */
async function cached(kind, key, make) {
  const path = `${DATA}/${kind}/${createHash('sha256').update(key).digest('hex')}`;
  try {
    return await readFile(path);
  } catch {
    if (!inFlight.has(path)) {
      inFlight.set(
        path,
        (async () => {
          const bytes = await make();
          await mkdir(`${DATA}/${kind}`, { recursive: true });
          await writeFile(`${path}.tmp`, bytes);
          await rename(`${path}.tmp`, path); // a crash mid-write must not leave half a file under the final name
          return bytes;
        })().finally(() => inFlight.delete(path)),
      );
    }
    return inFlight.get(path);
  }
}

async function speak(text) {
  const res = await fetch('https://api.gradium.ai/api/speech/tts', {
    method: 'POST',
    headers: { 'x-api-key': process.env.GRADIUM_API_KEY ?? '', 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, voice_id: VOICE_ID, output_format: 'wav', only_audio: true }),
  });
  if (!res.ok) throw new Error(`Gradium answered ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

async function bass(id) {
  const track = await (await fetch(`https://api.deezer.com/track/${id}`)).json();
  if (!track.preview) throw new Error(`Deezer has no preview for track ${id}`);
  // Keep what is under 200 Hz, then raise it one octave: a phone speaker cannot play a real bass line.
  const filter = 'lowpass=f=200,lowpass=f=200,asetrate=88200,aresample=44100,atempo=0.5,volume=6dB,alimiter=limit=0.9';
  const ffmpeg = spawn('ffmpeg', ['-v', 'error', '-ss', '8', '-t', '8', '-i', track.preview, '-af', filter, '-f', 'mp3', 'pipe:1']);
  const chunks = [];
  let errors = '';
  ffmpeg.stdout.on('data', (c) => chunks.push(c));
  ffmpeg.stderr.on('data', (c) => (errors += c));
  const code = await new Promise((resolve) => ffmpeg.on('close', resolve).on('error', () => resolve(-1)));
  if (code !== 0 || chunks.length === 0) throw new Error(`ffmpeg failed: ${errors.slice(0, 200)}`);
  return Buffer.concat(chunks);
}

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const send = (status, type, body) => res.writeHead(status, { 'Content-Type': type, 'Access-Control-Allow-Origin': '*' }).end(body);
  try {
    if (url.pathname === '/health') return send(200, 'text/plain', 'ok');
    if (TOKEN && url.searchParams.get('k') !== TOKEN) return send(401, 'text/plain', 'missing or wrong k');

    if (url.pathname === '/voice') {
      const text = url.searchParams.get('text')?.trim();
      if (!text || text.length > MAX_CHARS) return send(400, 'text/plain', `text is required, ${MAX_CHARS} characters at most`);
      return send(200, 'audio/wav', await cached('voice', `${VOICE_ID}:${text}`, () => speak(text)));
    }
    if (url.pathname === '/bass') {
      const id = url.searchParams.get('id');
      if (!/^\d{1,15}$/.test(id ?? '')) return send(400, 'text/plain', 'id must be a Deezer track id');
      return send(200, 'audio/mpeg', await cached('bass', id, () => bass(id)));
    }
    send(404, 'text/plain', 'not found');
  } catch (e) {
    console.error(req.url, e);
    send(502, 'text/plain', String(e.message ?? e));
  }
}).listen(PORT, () => console.log(`keymotion server on :${PORT}`));
