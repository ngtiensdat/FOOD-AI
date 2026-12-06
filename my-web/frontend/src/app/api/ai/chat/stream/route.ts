export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const FORWARDED_REQUEST_HEADERS = [
  'cookie',
  'x-xsrf-token',
  'x-csrf-token',
  'accept-language',
  'authorization',
] as const;

/**
 * Pass-through streaming proxy for `POST /api/ai/chat/stream`.
 * Bypassing Next.js `rewrites()` prevents response buffering so SSE tokens arrive immediately.
 */
export async function POST(request: Request): Promise<Response> {
  const backendBase = (
    process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:3001'
  ).replace(/\/+$/, '');

  const upstreamHeaders = new Headers();
  upstreamHeaders.set(
    'content-type',
    request.headers.get('content-type') || 'application/json',
  );
  upstreamHeaders.set('accept', 'text/event-stream');

  for (const name of FORWARDED_REQUEST_HEADERS) {
    const val = request.headers.get(name);
    if (val) {
      upstreamHeaders.set(name, val);
    }
  }

  let bodyText = '';
  try {
    bodyText = await request.text();
  } catch {
    return new Response(
      JSON.stringify({ message: 'Invalid request body' }),
      {
        status: 400,
        headers: { 'content-type': 'application/json' },
      },
    );
  }

  let upstreamRes: Response;
  try {
    upstreamRes = await fetch(`${backendBase}/ai/chat/stream`, {
      method: 'POST',
      headers: upstreamHeaders,
      body: bodyText,
      signal: request.signal,
      cache: 'no-store',
    });
  } catch (error) {
    if (request.signal.aborted) {
      return new Response(null, { status: 499 });
    }
    const message =
      error instanceof Error ? error.message : 'Upstream stream unavailable';
    return new Response(JSON.stringify({ message }), {
      status: 502,
      headers: { 'content-type': 'application/json' },
    });
  }

  const responseHeaders = new Headers();
  const contentType = upstreamRes.headers.get('content-type') || '';

  if (contentType.includes('text/event-stream')) {
    responseHeaders.set('content-type', 'text/event-stream; charset=utf-8');
    responseHeaders.set('cache-control', 'no-cache, no-transform');
    responseHeaders.set('connection', 'keep-alive');
    responseHeaders.set('x-accel-buffering', 'no');
  } else if (contentType) {
    responseHeaders.set('content-type', contentType);
  }

  const setCookies =
    typeof upstreamRes.headers.getSetCookie === 'function'
      ? upstreamRes.headers.getSetCookie()
      : [];
  for (const cookie of setCookies) {
    responseHeaders.append('set-cookie', cookie);
  }

  return new Response(upstreamRes.body, {
    status: upstreamRes.status,
    headers: responseHeaders,
  });
}
