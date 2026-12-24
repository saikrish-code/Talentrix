import type { UserRole } from '@talentrix/shared-types';

declare module 'next-auth' {
  interface Session {
    user: { id: string; name: string; email: string; role: UserRole };
  }
  interface User {
    role: UserRole;
    accessToken: string;
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    role: UserRole;
    accessToken: string;
  }
}
