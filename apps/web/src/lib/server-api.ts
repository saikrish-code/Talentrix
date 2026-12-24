/** Settings only the server uses. Never import this from a client component. */

/** The API's address. On Vercel the service binding sets API_INTERNAL_URL. */
export function apiUrl(path: string) {
  const base = process.env['API_INTERNAL_URL'] || 'http://localhost:4000';
  return `${base.replace(/\/$/, '')}/api/v1${path}`;
}

/** Signs the session cookie. JWT_SECRET is enough when both apps share one environment. */
export const authSecret =
  process.env.NEXTAUTH_SECRET ||
  process.env.JWT_SECRET ||
  // Without a secret, next-auth refuses to run in production
  (process.env.NODE_ENV === 'production' ? '' : 'development-only-secret');

/** The first address is the visitor; proxies add theirs after it. */
export function clientIp(forwardedFor: string | null | undefined) {
  return forwardedFor?.split(',')[0]?.trim() || 'unknown';
}
