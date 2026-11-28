// Text in, spoken audio out, through Gradium. Runs on the server so the API key never reaches the phone.
// shortcut: open to anyone who can reach this server and cached in memory only; add auth and a disk cache before leaving the hackathon network.
const VOICE_ID = process.env.GRADIUM_VOICE_ID ?? 'POBHtemksfWQbng0'; // Garrett: low, calm American voice
const MAX_CHARS = 600;
const cache = new Map<string, Promise<ArrayBuffer>>();

async function synthesize(text: string) {
  const res = await fetch('https://api.gradium.ai/api/speech/tts', {
    method: 'POST',
    headers: { 'x-api-key': process.env.GRADIUM_API_KEY ?? '', 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, voice_id: VOICE_ID, output_format: 'wav', only_audio: true }),
  });
  if (!res.ok) throw new Error(`Gradium ${res.status}`);
  return res.arrayBuffer();
}

export async function GET(request: Request) {
  const text = new URL(request.url).searchParams.get('text')?.trim();
  if (!text || text.length > MAX_CHARS) return new Response('text is required, 600 characters at most', { status: 400 });
  if (!cache.has(text)) cache.set(text, synthesize(text));
  try {
    return new Response(await cache.get(text), { headers: { 'Content-Type': 'audio/wav' } });
  } catch (e) {
    cache.delete(text); // a failed call must not be remembered
    return new Response(String(e), { status: 502 });
  }
}
