// Keymotion media server: the two things the phone cannot do itself.
//   GET /voice?text=...  a sentence spoken by Gradium (the API key stays here)
//   GET /bass?id=...     8 seconds of a Deezer preview with only its bass line, raised one octave
//   POST /recap          recap slides rewritten by a Claude agent, which runs as a one-off Kubernetes job;
//                        the server gives it a few facts about each artist, read from Deezer
// Every result is kept on disk, so a sentence or a track is only ever made once.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';

import { factsFrom, numbersKept } from './recap-facts.mjs';

const PORT = process.env.PORT ?? 8080;
const DATA = process.env.DATA_DIR ?? './data';
const TOKEN = process.env.API_TOKEN; // when set, every request must carry ?k=<token>
const VOICE_ID = process.env.GRADIUM_VOICE_ID ?? 'POBHtemksfWQbng0'; // Garrett: low, calm American voice
const MAX_CHARS = 600;

const inFlight = new Map();
const hash = (key) => createHash('sha256').update(key).digest('hex');

/** Returns the file for `key`, making it with `make` the first time. Concurrent requests share one `make`. */
async function cached(kind, key, make) {
  const path = `${DATA}/${kind}/${hash(key)}`;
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

// --- Recap agent -------------------------------------------------------------------------------------------------

const NS = 'keymotion';
const MAX_JOBS = 2; // the VPS has 4 GB; more agents at once would starve the rest
const SA = '/var/run/secrets/kubernetes.io/serviceaccount';

/** Calls the Kubernetes API of the cluster this pod runs in. */
async function k8s(path, body) {
  const res = await fetch(`https://kubernetes.default.svc${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: `Bearer ${await readFile(`${SA}/token`, 'utf8')}`, 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, json: await res.json().catch(() => ({})) };
}

const jobSpec = (name, input) => ({
  apiVersion: 'batch/v1',
  kind: 'Job',
  metadata: { name, labels: { app: 'recap-agent' } },
  spec: {
    backoffLimit: 0,
    activeDeadlineSeconds: 180,
    ttlSecondsAfterFinished: 900,
    template: {
      spec: {
        restartPolicy: 'Never',
        automountServiceAccountToken: false, // the agent gets no access to the cluster
        containers: [
          {
            name: 'agent',
            image: 'keymotion-agent:latest',
            imagePullPolicy: 'Never',
            env: [{ name: 'INPUT', value: input }],
            envFrom: [{ secretRef: { name: 'claude' } }],
            resources: { limits: { memory: '768Mi' } },
          },
        ],
      },
    },
  },
});

const isText = (v, max) => typeof v === 'string' && v.length > 0 && v.length <= max;

/** Throws unless `slides` is what the app sends: a short list of {title, text, image?, artist?}. */
function checkSlides(slides) {
  const ok =
    Array.isArray(slides) &&
    slides.length > 0 &&
    slides.length <= 8 &&
    slides.every(
      (s) =>
        isText(s?.title, 120) &&
        isText(s.text, 400) &&
        (s.image === undefined || isText(s.image, 300)) &&
        (s.artist === undefined || (Number.isInteger(s.artist?.id) && isText(s.artist.name, 120))),
    );
  if (!ok) throw new Error('slides must be 1 to 8 items of {title, text, image?, artist?}');
}

/** What Deezer lists for an artist, as sentences the agent may use. Empty when Deezer does not answer. */
async function artistFacts(id) {
  try {
    // shortcut: kept on disk for good, so a new release is not seen; add an expiry if the app outlives the demo.
    const kept = await cached('facts', String(id), async () => {
      const dz = async (path) => {
        const json = await (await fetch(`https://api.deezer.com/artist/${id}${path}`)).json();
        if (json.error) throw new Error(json.error.message); // Deezer reports its quota with a 200
        return json.data ?? [];
      };
      const [albums, top] = await Promise.all([dz('/albums?limit=100'), dz('/top?limit=1')]);
      return JSON.stringify(factsFrom(albums, top[0]));
    });
    return JSON.parse(kept);
  } catch (e) {
    console.error('facts', id, e);
    return [];
  }
}

/** The slides as the agent gets them: every artist slide carries that artist's facts, except the last one, which asks for support. */
const withFacts = (slides) =>
  Promise.all(slides.map(async (s, i) => (s.artist && i < slides.length - 1 ? { ...s, facts: await artistFacts(s.artist.id) } : s)));

/** The agent's answer laid over the template slides. Anything it got wrong falls back to the template, slide by slide. */
function merge(slides, log) {
  let answer = [];
  try {
    const { result } = JSON.parse(log.trim().split('\n').at(-1));
    answer = JSON.parse(result.slice(result.indexOf('{'), result.lastIndexOf('}') + 1)).slides;
  } catch {
    // unreadable answer: every slide keeps its template
  }
  if (!Array.isArray(answer) || answer.length !== slides.length) answer = [];
  return slides.map(({ facts = [], ...s }, i) => ({
    ...s,
    // A number that is neither in the slide nor in its facts is one the agent made up.
    text: isText(answer[i]?.text, 220) && numbersKept(answer[i].text, [s.title, s.text, ...facts].join(' ')) ? answer[i].text : s.text,
    // Only Deezer's own image host: the agent must not be able to point the app at an arbitrary URL.
    image: isText(answer[i]?.image, 300) && answer[i].image.startsWith('https://cdn-images.dzcdn.net/') ? answer[i].image : s.image,
  }));
}

/** Starts the agent job for these slides, or returns its result. The same slides always map to the same job. */
async function recap(slides) {
  checkSlides(slides);
  // The prefix keeps recaps made before the agent had facts from being served again.
  const id = hash(`facts:${JSON.stringify(slides)}`);
  const path = `${DATA}/recap/${id}`;
  try {
    return { status: 'ready', slides: JSON.parse(await readFile(path, 'utf8')) };
  } catch {
    // not made yet
  }
  const name = `recap-${id.slice(0, 20)}`;
  const jobs = `/apis/batch/v1/namespaces/${NS}/jobs`;
  const job = await k8s(`${jobs}/${name}`);
  if (job.status === 404) {
    const all = await k8s(`${jobs}?labelSelector=app%3Drecap-agent`);
    const running = (all.json.items ?? []).filter((j) => j.status?.active).length;
    if (running < MAX_JOBS) await k8s(jobs, jobSpec(name, JSON.stringify(await withFacts(slides))));
    return { status: 'pending' };
  }
  if (job.json.status?.failed) return { status: 'failed' };
  if (!job.json.status?.succeeded) return { status: 'pending' };
  const pods = await k8s(`/api/v1/namespaces/${NS}/pods?labelSelector=job-name%3D${name}`);
  const pod = pods.json.items?.[0]?.metadata?.name;
  const log = await fetch(`https://kubernetes.default.svc/api/v1/namespaces/${NS}/pods/${pod}/log`, {
    headers: { Authorization: `Bearer ${await readFile(`${SA}/token`, 'utf8')}` },
  }).then((r) => r.text());
  const merged = merge(await withFacts(slides), log);
  await mkdir(`${DATA}/recap`, { recursive: true });
  await writeFile(path, JSON.stringify(merged));
  return { status: 'ready', slides: merged };
}

async function readBody(req) {
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 20000) throw new Error('body too large');
  }
  return JSON.parse(body);
}

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type' };
  const send = (status, type, body) => res.writeHead(status, { 'Content-Type': type, ...cors }).end(body);
  try {
    if (req.method === 'OPTIONS') return send(204, 'text/plain', '');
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
    if (url.pathname === '/recap' && req.method === 'POST') {
      let slides;
      try {
        slides = (await readBody(req)).slides;
        checkSlides(slides);
      } catch (e) {
        return send(400, 'text/plain', String(e.message));
      }
      return send(200, 'application/json', JSON.stringify(await recap(slides)));
    }
    send(404, 'text/plain', 'not found');
  } catch (e) {
    console.error(req.url, e);
    send(502, 'text/plain', String(e.message ?? e));
  }
// HOST=127.0.0.1 keeps it to this computer (a local demo without a token); unset, it listens everywhere, as on the VPS.
}).listen(PORT, process.env.HOST, () => console.log(`keymotion server on ${process.env.HOST ?? ''}:${PORT}`));
