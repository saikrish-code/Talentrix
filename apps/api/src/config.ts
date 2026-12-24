/** Settings read from the environment, checked once at startup. */
export function jwtSecret(): string {
  const secret = process.env['JWT_SECRET'];
  if (secret) return secret;
  if (process.env['NODE_ENV'] === 'production') {
    throw new Error('JWT_SECRET is not set. Generate one with: openssl rand -base64 32');
  }
  return 'development-only-secret';
}
