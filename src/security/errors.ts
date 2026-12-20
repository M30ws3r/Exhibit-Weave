import { randomUUID } from 'node:crypto';
import { ValidationError } from './validate';

export class ForbiddenError extends Error {
  constructor() {
    super('Forbidden');
    this.name = 'ForbiddenError';
  }
}

export class NotFoundError extends Error {
  constructor() {
    super('Not found');
    this.name = 'NotFoundError';
  }
}

export interface SafeError {
  error: { code: 'INVALID_INPUT' | 'FORBIDDEN' | 'NOT_FOUND' | 'INTERNAL'; message: string; ref: string; fields?: string[] };
}

/**
 * Map any thrown value to a response that reveals no stack traces, SQL, hostnames or key ids.
 * Full details go to Forge logs only, tied to the reference id shown to the user.
 */
export function toSafeError(err: unknown, where: string): SafeError {
  const ref = randomUUID().slice(0, 8);
  if (err instanceof ValidationError) {
    return { error: { code: 'INVALID_INPUT', message: 'Some inputs are not valid.', ref, fields: err.fields } };
  }
  if (err instanceof ForbiddenError) return { error: { code: 'FORBIDDEN', message: 'You do not have access to this.', ref } };
  if (err instanceof NotFoundError) return { error: { code: 'NOT_FOUND', message: 'Not found.', ref } };
  const name = err instanceof Error ? err.name : typeof err;
  // Server-side log only: provider error codes help diagnosis (e.g. Forge SQL code/debug). Truncated.
  const e = err as { code?: unknown; debug?: unknown; migrationName?: unknown; cause?: { message?: unknown } };
  const extra = [
    e?.code ? `code=${String(e.code)}` : '',
    e?.migrationName ? `migration=${String(e.migrationName)}` : '',
    e?.cause?.message ? `cause=${String(e.cause.message).slice(0, 200)}` : '',
    e?.debug ? `debug=${JSON.stringify(e.debug).slice(0, 300)}` : '',
  ].filter(Boolean).join(' ');
  console.error(`[${where}] ref=${ref} ${name}`, err instanceof Error ? err.message : '', extra);
  return { error: { code: 'INTERNAL', message: 'Something went wrong. Quote the reference if you contact support.', ref } };
}
