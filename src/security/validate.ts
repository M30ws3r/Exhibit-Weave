import { z } from 'zod';
import { isIsoDate } from '../core/dates';

/**
 * Input validation (zod) + sanitisation for every entry point:
 * UI resolvers, Rovo/MCP actions, the public webtrigger and external feeds.
 */

// Control characters except tab/newline, zero-width and bidi overrides (used to hide prompt-injection text).
const UNSAFE_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g;
const TAGS = /<[^>]*>/g;

/** Normalise and strip markup/control characters; never trust text from users, Jira or external feeds. */
export function cleanText(input: unknown, maxLen = 500): string {
  if (typeof input !== 'string') return '';
  return input
    .normalize('NFKC')
    .replace(TAGS, ' ')
    .replace(UNSAFE_CHARS, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export const isoDate = z.string().refine(isIsoDate, 'Invalid date');
export const exhibitionKey = z.string().regex(/^[A-Z0-9][A-Z0-9-]{1,39}$/, 'Invalid exhibition key');
export const slotId = z.string().regex(/^[A-Za-z0-9_-]{1,20}$/, 'Invalid slot id');
export const jiraProjectKey = z.string().regex(/^[A-Z][A-Z0-9_]{1,9}$/, 'Invalid project key');
export const jiraIssueKey = z.string().regex(/^[A-Z][A-Z0-9_]{1,9}-\d{1,9}$/, 'Invalid issue key');
export const accountId = z.string().regex(/^[A-Za-z0-9:_-]{1,128}$/, 'Invalid account id');
export const country = z.enum(['US', 'FR', 'KR', 'JP', 'IT']);

// Rovo passes numbers as strings sometimes; coerce but bound.
const intIn = (min: number, max: number) => z.coerce.number().int().min(min).max(max);

export const forecastInput = z.object({
  exhibitionKey,
  extendDays: intIn(-365, 365).default(0),
  lateOpeningHours: intIn(0, 8).default(0),
});

export const substituteInput = z.object({
  exhibitionKey,
  slotId,
  extendDays: intIn(-365, 365).default(0),
});

export const createTasksInput = z.object({
  exhibitionKey,
  extendDays: intIn(-365, 365).default(0),
  projectKey: jiraProjectKey,
  approverAccountId: accountId.optional(),
});

export const searchInput = z.object({
  country,
  query: z.string().max(80).transform((s) => cleanText(s, 80)).default(''),
});

export const objectDetailInput = z.object({ objectId: z.string().regex(/^[A-Z0-9-]{3,40}$/) });

/** Parse and return a typed value, or throw a safe, generic validation error. */
export function parse<T>(schema: z.ZodType<T>, raw: unknown): T {
  const r = schema.safeParse(raw);
  if (!r.success) {
    const fields = [...new Set(r.error.issues.map((i) => i.path.join('.') || 'input'))];
    throw new ValidationError(fields);
  }
  return r.data;
}

export class ValidationError extends Error {
  constructor(readonly fields: string[]) {
    super(`Invalid input: ${fields.join(', ')}`);
    this.name = 'ValidationError';
  }
}
