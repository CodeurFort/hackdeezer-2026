// Web-only proxy to the public Deezer API (it has no CORS headers). Host is fixed.
export async function GET(request: Request) {
  const url = new URL(request.url);
  const res = await fetch('https://api.deezer.com' + url.pathname.replace(/^\/dz/, '') + url.search);
  return Response.json(await res.json(), { status: res.status });
}
