import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';

// Compared against when the email is unknown, so both cases take the same time
const UNKNOWN_USER_HASH = bcrypt.hashSync('no such user', 10);

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService
  ) {}

  async login(email: string, password: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    const matches = await bcrypt.compare(password, user?.passwordHash ?? UNKNOWN_USER_HASH);
    if (!user || !matches || user.status !== 'ACTIVE' || !user.tenantId) {
      throw new UnauthorizedException('Wrong email or password.');
    }
    return {
      accessToken: this.jwt.sign({ sub: user.id }),
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
    };
  }
}
