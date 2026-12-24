import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { InterviewDecision, InterviewType } from '@prisma/client';
import { z } from 'zod';
import { Allow, type AuthUser, CurrentUser, Public } from '../common/auth';
import { ZodPipe } from '../common/zod.pipe';
import { InterviewsService } from './interviews.service';

const scheduleSchema = z.object({
  applicationId: z.string().min(1),
  type: z.nativeEnum(InterviewType),
  round: z.number().int().min(1).max(20).default(1),
  durationMinutes: z.number().int().min(15).max(480).default(60),
  startAt: z.coerce.date().optional(), // leave out to get a self-scheduling link
  meetingUrl: z.union([z.literal(''), z.string().trim().url().regex(/^https?:\/\//i, 'Use a web address.').max(500)]).optional(),
  interviewerIds: z.array(z.string()).min(1, 'Choose at least one interviewer.').max(10),
});
export type ScheduleInput = z.infer<typeof scheduleSchema>;

const rating = z.number().int().min(1).max(5);
const feedbackSchema = z.object({
  decision: z.nativeEnum(InterviewDecision),
  technicalRating: rating,
  communicationRating: rating,
  cultureFitRating: rating,
  strengths: z.string().trim().max(3000).default(''),
  weaknesses: z.string().trim().max(3000).default(''),
  notes: z.string().trim().max(10_000).default(''),
  questionNotes: z.record(z.string().max(200), z.string().max(5000)).default({}),
});
export type FeedbackInput = z.infer<typeof feedbackSchema>;

const questionsSchema = z.object({
  competencies: z.array(z.string().trim().min(1).max(60)).max(8).default([]),
});
const slotSchema = z.object({ startAt: z.coerce.date() });
const rescheduleSchema = z.object({ startAt: z.coerce.date() });

@ApiTags('interviews')
@ApiBearerAuth()
@Controller('interviews')
export class InterviewsController {
  constructor(private readonly interviews: InterviewsService) {}

  /** The token in the link is the candidate's permission. */
  @Public()
  @Throttle({ default: { ttl: 60_000, limit: 30 } })
  @Get('self-schedule/:token')
  openLink(@Param('token') token: string) {
    return this.interviews.openLink(token);
  }

  @Public()
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @Post('self-schedule/:token')
  pickSlot(
    @Param('token') token: string,
    @Body(new ZodPipe(slotSchema)) dto: z.infer<typeof slotSchema>
  ) {
    return this.interviews.pickSlot(token, dto.startAt);
  }

  @Get()
  @Allow('interviews:read')
  findAll(@CurrentUser() user: AuthUser) {
    return this.interviews.findAll(user);
  }

  @Post()
  @Allow('interviews:schedule')
  schedule(@CurrentUser() user: AuthUser, @Body(new ZodPipe(scheduleSchema)) dto: ScheduleInput) {
    return this.interviews.schedule(user, dto);
  }

  @Get(':id')
  @Allow('interviews:read')
  findOne(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.interviews.findOne(user, id);
  }

  @Post(':id/reschedule')
  @Allow('interviews:schedule')
  reschedule(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body(new ZodPipe(rescheduleSchema)) dto: z.infer<typeof rescheduleSchema>
  ) {
    return this.interviews.reschedule(user, id, dto.startAt);
  }

  @Post(':id/cancel')
  @Allow('interviews:schedule')
  cancel(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.interviews.cancel(user, id);
  }

  @Post(':id/questions')
  @Allow('ai:interview_questions')
  questions(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body(new ZodPipe(questionsSchema)) dto: z.infer<typeof questionsSchema>
  ) {
    return this.interviews.generateQuestions(user, id, dto.competencies);
  }

  @Post(':id/feedback')
  @Allow('interviews:feedback')
  feedback(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body(new ZodPipe(feedbackSchema)) dto: FeedbackInput
  ) {
    return this.interviews.submitFeedback(user, id, dto);
  }
}
