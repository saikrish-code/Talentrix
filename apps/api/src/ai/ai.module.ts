import { Global, Module } from '@nestjs/common';
import { AiService } from './ai.service';
import { MatchingService } from './matching.service';

@Global()
@Module({ providers: [AiService, MatchingService], exports: [AiService, MatchingService] })
export class AiModule {}
