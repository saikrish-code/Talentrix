import type { NextAuthOptions } from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';
import { apiUrl, authSecret, clientIp } from './server-api';

export const authOptions: NextAuthOptions = {
  secret: authSecret,
  providers: [
    CredentialsProvider({
      name: 'Credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials, req) {
        let response: Response;
        try {
          response = await fetch(apiUrl('/auth/login'), {
            method: 'POST',
            headers: {
              'content-type': 'application/json',
              'x-client-ip': clientIp(req.headers?.['x-forwarded-for']),
            },
            body: JSON.stringify({ email: credentials?.email, password: credentials?.password }),
            cache: 'no-store',
          });
        } catch {
          throw new Error('Unavailable');
        }
        if (response.status === 429) throw new Error('TooManyAttempts');
        if (response.status >= 500) throw new Error('Unavailable');
        if (!response.ok) return null;
        const { accessToken, user } = await response.json();
        return { ...user, accessToken };
      },
    }),
  ],
  // The same lifetime as the API's token
  session: { strategy: 'jwt', maxAge: 24 * 60 * 60 },
  pages: { signIn: '/auth/login' },
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.role = user.role;
        token.accessToken = user.accessToken;
      }
      return token;
    },
    // The API token stays in the httpOnly cookie; the browser only learns who is signed in
    session({ session, token }) {
      session.user = {
        id: token.sub ?? '',
        name: token.name ?? '',
        email: token.email ?? '',
        role: token.role,
      };
      return session;
    },
  },
};
