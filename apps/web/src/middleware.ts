import { withAuth } from 'next-auth/middleware';
import { authSecret } from '@/lib/server-api';

/** Sends visitors who are not signed in to the login page. The API checks every request again. */
export default withAuth({ secret: authSecret, pages: { signIn: '/auth/login' } });

export const config = {
  runtime: 'nodejs',
  matcher: [
    '/dashboard/:path*',
    '/jobs/:path*',
    '/candidates/:path*',
    '/recruitments/:path*',
    // Everything under /interviews except the candidate's own scheduling link
    '/interviews',
    '/interviews/((?!schedule/).*)',
    '/analytics/:path*',
    '/settings/:path*',
  ],
};
