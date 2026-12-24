import { randomBytes } from 'node:crypto';
import { BadRequestException, Body, ConflictException, Controller, ForbiddenException, Get, NotFoundException, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import * as bcrypt from 'bcryptjs';
import { z } from 'zod';
import { AuditService } from '../common/audit.service';
import { Allow, type AuthUser, CurrentUser } from '../common/auth';
import { ZodPipe } from '../common/zod.pipe';
import { PrismaService } from '../prisma/prisma.service';

const STAFF_ROLES = ['ADMIN', 'HR_MANAGER', 'RECRUITER', 'HIRING_MANAGER', 'INTERVIEWER'] as const;

const createSchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().toLowerCase().email(),
  role: z.enum(STAFF_ROLES),
});
const statusSchema = z.object({ status: z.enum(['ACTIVE', 'SUSPENDED']) });

const select = { id: true, name: true, email: true, role: true, status: true } as const;

@ApiTags('users')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService
  ) {}

  /** Names and roles only. Anyone who schedules interviews needs these to pick a panel. */
  @Get()
  @Allow('interviews:read')
  findAll(@CurrentUser() user: AuthUser) {
    return this.prisma.user.findMany({
      where: { tenantId: user.tenantId },
      select,
      orderBy: { name: 'asc' },
    });
  }

  /** Creates an account and returns its temporary password once. */
  @Post()
  @Allow('users:invite')
  async create(
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(createSchema)) dto: z.infer<typeof createSchema>
  ) {
    if (dto.role === 'ADMIN' && user.role !== 'ADMIN') {
      throw new ForbiddenException('Only an admin can add another admin.');
    }
    if (await this.prisma.user.findUnique({ where: { email: dto.email } })) {
      throw new ConflictException('An account with this email already exists.');
    }
    const temporaryPassword = randomBytes(9).toString('base64url');
    const created = await this.prisma.user.create({
      data: {
        ...dto,
        tenantId: user.tenantId,
        passwordHash: await bcrypt.hash(temporaryPassword, 10),
      },
      select,
    });
    await this.audit.record(user, 'Added user', { subject: created.name, detail: created.role });
    return { user: created, temporaryPassword };
  }

  @Patch(':id/status')
  @Allow('users:write')
  async setStatus(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body(new ZodPipe(statusSchema)) dto: z.infer<typeof statusSchema>
  ) {
    if (id === user.id) throw new BadRequestException('You cannot change your own access.');
    const target = await this.prisma.user.findFirst({ where: { id, tenantId: user.tenantId } });
    if (!target) throw new NotFoundException('User not found.');
    const updated = await this.prisma.user.update({ where: { id }, data: dto, select });
    await this.audit.record(user, dto.status === 'ACTIVE' ? 'Restored access' : 'Suspended access', {
      subject: updated.name,
    });
    return updated;
  }
}
