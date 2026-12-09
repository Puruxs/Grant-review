import { z } from 'zod';

export const USER_ROLES = ['program_officer', 'reviewer'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const APPLICATION_STATUSES = [
  'Submitted',
  'Assigned',
  'Under Review',
  'Decided',
] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export const DECISION_OUTCOMES = ['Approved', 'Declined', 'Waitlisted'] as const;
export type DecisionOutcome = (typeof DECISION_OUTCOMES)[number];

export const REVIEW_STATUSES = ['draft', 'completed'] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

export const EVENT_TYPES = [
  'created',
  'updated',
  'archived',
  'restored',
  'status_changed',
  'reviewer_assigned',
  'reviewer_removed',
  'due_date_changed',
  'review_completed',
  'conflict_declared',
  'comment',
] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export const MAX_ACTIVE_ASSIGNMENTS = 5;
export const MIN_REVIEWS_FOR_DECISION = 3;

export function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * Normalizes a monetary input string (up to 2 decimal places) without floating-point math.
 * Returns normalized "12345.67" string or null if invalid / non-positive.
 */
export function normalizeDecimalMoney(input: string | number): string | null {
  const raw = String(input).trim().replace(/[$,\s]/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(raw)) {
    return null;
  }
  const [wholeRaw, fracRaw = ''] = raw.split('.');
  const whole = wholeRaw.replace(/^0+(?=\d)/, '');
  const frac = fracRaw.padEnd(2, '0');
  if (whole === '0' && frac === '00') {
    return null;
  }
  return `${whole}.${frac}`;
}

export const isoDateSchema = z
  .string()
  .trim()
  .refine(isValidIsoDate, 'Date must be a valid YYYY-MM-DD value');

export const decimalMoneySchema = z
  .union([z.string(), z.number()])
  .transform((val, ctx) => {
    const normalized = normalizeDecimalMoney(val);
    if (!normalized) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Amount requested must be a positive decimal amount (up to 2 decimal places).',
      });
      return z.NEVER;
    }
    return normalized;
  });

export const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required.').transform((v) => v.toLowerCase()),
  password: z.string().min(1, 'Password is required.'),
});

export const createApplicationSchema = z.object({
  applicantOrganization: z.string().trim().min(1, 'Applicant organization name is required.').max(200),
  contactEmail: z.string().trim().email('Valid contact email is required.').transform((v) => v.toLowerCase()),
  fundingRound: z.string().trim().min(1, 'Funding round is required.').max(150),
  amountRequested: decimalMoneySchema,
  submissionDate: isoDateSchema,
  ownerId: z.coerce.number().int().positive('Owning program officer is required.'),
});

export const updateApplicationSchema = createApplicationSchema.partial();

export const transitionStatusSchema = z.object({
  status: z.enum(APPLICATION_STATUSES),
  decisionOutcome: z.enum(DECISION_OUTCOMES).optional().nullable(),
  decisionNotes: z.string().trim().max(2000).optional().nullable(),
});

export const assignReviewerSchema = z.object({
  reviewerId: z.coerce.number().int().positive('Valid reviewerId is required.'),
  dueDate: isoDateSchema,
});

export const updateDueDateSchema = z.object({
  dueDate: isoDateSchema,
});

export const upsertReviewSchema = z.object({
  impactScore: z.coerce.number().int().min(1).max(5),
  feasibilityScore: z.coerce.number().int().min(1).max(5),
  budgetScore: z.coerce.number().int().min(1).max(5),
  comments: z.string().trim().max(5000).default(''),
  submit: z.boolean().default(false),
});

export const declareConflictSchema = z.object({
  reason: z.string().trim().min(3, 'Please provide a short reason for the conflict of interest.').max(1000),
});

export const addCommentSchema = z.object({
  comment: z.string().trim().min(1, 'Comment cannot be empty.').max(3000),
});

export const bulkAssignSchema = z.object({
  fundingRound: z.string().trim().min(1, 'Funding round is required.'),
  reviewerIds: z.array(z.coerce.number().int().positive()).min(1, 'Select at least one reviewer.'),
  dueDate: isoDateSchema,
});
