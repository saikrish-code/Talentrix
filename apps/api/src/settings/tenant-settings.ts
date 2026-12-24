import type { ScoringWeights } from '@talentrix/shared-types';
import { z } from 'zod';

const percent = z.number().int().min(0).max(100);
const template = z.object({
  subject: z.string().trim().min(1).max(300),
  body: z.string().trim().min(1).max(10_000),
});

export const TEMPLATE_TYPES = ['received', 'interview', 'offer', 'rejection'] as const;
export type TemplateType = (typeof TEMPLATE_TYPES)[number];

const weightsSchema: z.ZodType<ScoringWeights> = z
  .object({ skills: percent, experience: percent, seniority: percent })
  .refine((w) => w.skills + w.experience + w.seniority === 100, 'The weights must add up to 100%.');

export const settingsUpdateSchema = z
  .object({
    companyName: z.string().trim().min(1).max(100),
    accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Use a hex color such as #4f46e5.'),
    weights: weightsSchema,
    templates: z.object({
      received: template,
      interview: template,
      offer: template,
      rejection: template,
    }),
  })
  .partial();

export interface TenantSettings {
  accentColor: string | null;
  weights: ScoringWeights;
  templates: Record<TemplateType, { subject: string; body: string }>;
}

const sign = 'Kind regards,\nThe {{company}} hiring team';
const DEFAULTS: TenantSettings = {
  accentColor: null,
  weights: { skills: 40, experience: 35, seniority: 25 },
  templates: {
    received: {
      subject: 'We received your application for {{job}}',
      body: `Dear {{candidate}},\n\nThank you for applying for the {{job}} role at {{company}}. Our team is reviewing your application and will write to you about the next step.\n\n${sign}`,
    },
    interview: {
      subject: 'Interview for {{job}} at {{company}}',
      body: `Dear {{candidate}},\n\nWe would like to invite you to an interview for the {{job}} role at {{company}}.\n\n${sign}`,
    },
    offer: {
      subject: 'Your offer for {{job}} at {{company}}',
      body: `Dear {{candidate}},\n\nWe are pleased to offer you the {{job}} role at {{company}}. The formal offer letter will follow separately. Please tell us if you have any questions.\n\n${sign}`,
    },
    rejection: {
      subject: 'Your application for {{job}} at {{company}}',
      body: `Dear {{candidate}},\n\nThank you for your time and interest in the {{job}} role at {{company}}. We have decided to move forward with other candidates. We wish you every success in your search.\n\n${sign}`,
    },
  },
};

export function readSettings(stored: unknown): TenantSettings {
  const s = (stored ?? {}) as Partial<TenantSettings>;
  return {
    accentColor: s.accentColor ?? DEFAULTS.accentColor,
    weights: s.weights ?? DEFAULTS.weights,
    templates: { ...DEFAULTS.templates, ...s.templates },
  };
}
