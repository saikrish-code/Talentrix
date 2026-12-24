import type { InterviewQuestion } from './ai';
import type { InterviewType, InterviewStatus, InterviewDecision } from './enums';

// ============================================================
// Interview domain types
// ============================================================

export interface InterviewFeedback {
  id: string;
  interviewId: string;
  interviewerId: string;
  decision: InterviewDecision;
  overallRating: number; // 1-5
  technicalRating: number | null;
  communicationRating: number | null;
  cultureFitRating: number | null;
  strengths: string;
  weaknesses: string;
  notes: string;
  submittedAt: string;
}

export interface Interview {
  id: string;
  applicationId: string;
  type: InterviewType;
  status: InterviewStatus;
  round: number; // 1-based
  startAt: string | null; // null until the candidate picks a slot
  endAt: string | null;
  durationMinutes: number;
  meetingUrl: string | null;
  interviewerIds: string[];
  feedback: InterviewFeedback[];
  questions: InterviewQuestion[] | null;
  tenantId: string;
  scheduledById: string;
  createdAt: string;
  updatedAt: string;
}

export interface ScheduleInterviewDto {
  applicationId: string;
  type: InterviewType;
  round: number;
  startAt?: string; // leave out to send a self-scheduling link
  interviewerIds: string[];
}

export interface SubmitFeedbackDto {
  decision: InterviewDecision;
  overallRating: number;
  technicalRating?: number;
  communicationRating?: number;
  cultureFitRating?: number;
  strengths: string;
  weaknesses: string;
  notes: string;
}
