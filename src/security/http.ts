/**
 * HTTP hardening for the optional public API (Forge web trigger).
 * Forge web triggers are served only over HTTPS by Atlassian; HSTS below keeps
 * browsers from ever downgrading the companion web app's calls.
 */

const DEFAULT_ORIGINS = ['https://myapp.com'];

/** Exact-match allowlist. Only https:// origins are accepted; '*' is never allowed. */
export function allowedOrigins(env: NodeJS.ProcessEnv = process.env): Set<string> {
  const raw = env.EW_ALLOWED_ORIGINS?.split(',').map((s) => s.trim()).filter(Boolean);
  const list = raw && raw.length ? raw : DEFAULT_ORIGINS;
  return new Set(list.filter((o) => /^https:\/\/[a-z0-9.-]+(:\d{1,5})?$/i.test(o) && o !== '*'));
}

export type HeaderMap = Record<string, string[]>;

export const SECURITY_HEADERS: HeaderMap = {
  'Strict-Transport-Security': ['max-age=63072000; includeSubDomains; preload'],
  'X-Content-Type-Options': ['nosniff'],
  'Content-Security-Policy': ["default-src 'none'; frame-ancestors 'none'"],
  'Referrer-Policy': ['no-referrer'],
  'Cache-Control': ['no-store'],
  'Content-Type': ['application/json; charset=utf-8'],
};

/** CORS headers for a request origin. Unknown origins get no CORS grant at all. */
export function corsHeaders(origin: string | undefined, allow: Set<string> = allowedOrigins()): HeaderMap {
  const h: HeaderMap = { Vary: ['Origin'] };
  if (origin && allow.has(origin)) {
    h['Access-Control-Allow-Origin'] = [origin];
    h['Access-Control-Allow-Credentials'] = ['true'];
    h['Access-Control-Allow-Methods'] = ['GET, OPTIONS'];
    h['Access-Control-Allow-Headers'] = ['Authorization, Content-Type'];
    h['Access-Control-Max-Age'] = ['600'];
  }
  return h;
}

export function header(headers: Record<string, string[]> | undefined, name: string): string | undefined {
  if (!headers) return undefined;
  const key = Object.keys(headers).find((k) => k.toLowerCase() === name.toLowerCase());
  return key ? headers[key]?.[0] : undefined;
}
