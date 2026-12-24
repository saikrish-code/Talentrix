import { getToken } from 'next-auth/jwt';
import { type NextRequest, NextResponse } from 'next/server';
import { apiUrl, authSecret, clientIp } from '@/lib/server-api';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

/** Passes browser requests to the API and adds the signed-in user's token. */
async function forward(request: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  if (path.some((part) => part === '.' || part === '..')) {
    return NextResponse.json({ message: 'Not found' }, { status: 404 });
  }
  const token = await getToken({ req: request, secret: authSecret });
  const headers = new Headers({ 'x-client-ip': clientIp(request.headers.get('x-forwarded-for')) });
  const contentType = request.headers.get('content-type');
  if (contentType) headers.set('content-type', contentType);
  if (token) headers.set('authorization', `Bearer ${token.accessToken}`);

  let response: Response;
  try {
    response = await fetch(
      apiUrl(`/${path.map(encodeURIComponent).join('/')}${request.nextUrl.search}`),
      {
        method: request.method,
        headers,
        body: request.method === 'GET' ? null : await request.arrayBuffer(),
        cache: 'no-store',
      }
    );
  } catch {
    return NextResponse.json(
      { message: 'The server is not responding. Please try again in a moment.' },
      { status: 503 }
    );
  }

  const kept = new Headers({ 'cache-control': 'private, no-store' });
  for (const name of ['content-type', 'content-disposition']) {
    const value = response.headers.get(name);
    if (value) kept.set(name, value);
  }
  return new NextResponse(response.body, { status: response.status, headers: kept });
}

export { forward as GET, forward as POST, forward as PUT, forward as PATCH };
