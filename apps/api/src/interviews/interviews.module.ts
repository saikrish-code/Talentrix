import { Module } from '@nestjs/common';
import { InterviewsController } from './interviews.controller';
import { InterviewsService } from './interviews.service';

@Module({ providers: [InterviewsService], controllers: [InterviewsController] })
export class InterviewsModule {}
