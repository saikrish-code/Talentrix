import { BadRequestException, Body, Controller, Get, Param, Post, Query, Res, StreamableFile, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { z } from 'zod';
import { Allow, type AuthUser, CurrentUser, Public } from '../common/auth';
import { ZodPipe } from '../common/zod.pipe';
import { CandidatesService } from './candidates.service';
import { MAX_RESUME_BYTES } from './resume-file';

const optional = (max: number) => z.string().trim().max(max).optional();
const applySchema = z.object({
  jobId: z.string().min(1),
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().min(1).max(100),
  email: z.string().trim().toLowerCase().email(),
  phone: optional(40),
  location: optional(150),
  // http(s) only: this becomes a link that recruiters click
  link: z.union([z.literal(''), z.string().trim().url().regex(/^https?:\/\//i, 'Use a web address.').max(300)]).optional(),
  coverNote: optional(5000),
  availability: optional(100),
  salaryExpectation: optional(100),
});
export type ApplyInput = z.infer<typeof applySchema>;

const purgeSchema = z.object({ email: z.string().trim().toLowerCase().email() });

@ApiTags('candidates')
@ApiBearerAuth()
@Controller('candidates')
export class CandidatesController {
  constructor(private readonly candidates: CandidatesService) {}

  @Public()
  @Throttle({ default: { ttl: 60_000, limit: 5 } })
  @Post('apply')
  @UseInterceptors(FileInterceptor('resume', { limits: { fileSize: MAX_RESUME_BYTES, files: 1 } }))
  apply(
    @Body(new ZodPipe(applySchema)) dto: ApplyInput,
    @UploadedFile() file?: Express.Multer.File
  ) {
    if (!file) throw new BadRequestException('Please attach your resume.');
    return this.candidates.apply(dto, file);
  }

  @Get()
  @Allow('applications:read')
  findAll(@CurrentUser() user: AuthUser, @Query('search') search?: string) {
    return this.candidates.findAll(user.tenantId, search?.trim());
  }

  /** Deletes a person's profile, files, applications and interviews for good. */
  @Post('purge')
  @Allow('applications:delete')
  purge(
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(purgeSchema)) dto: z.infer<typeof purgeSchema>
  ) {
    return this.candidates.purge(user, dto.email);
  }

  @Get(':id')
  @Allow('applications:read')
  findOne(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.candidates.findOne(user.tenantId, id);
  }

  @Get(':id/documents/:documentId')
  @Allow('applications:read')
  async download(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Param('documentId') documentId: string,
    @Res({ passthrough: true }) res: Response
  ) {
    const document = await this.candidates.document(user.tenantId, id, documentId);
    res.set({
      'Content-Type': document.mimeType,
      'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(document.name)}`,
      'Cache-Control': 'private, no-store',
    });
    return new StreamableFile(document.data);
  }
}
