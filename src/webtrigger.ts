import type { WebTriggerRequest, WebTriggerResponse } from '@forge/api';
import { z } from 'zod';
import { KvsApiKeyStore } from './data/kvs-stores';
import { scenario, summarise } from './service';
import { checkApiKey, type ApiKeyStore } from './security/apikeys';
import { toSafeError } from './security/errors';
import { corsHeaders, header, SECURITY_HEADERS, type HeaderMap } from './security/http';
import { exhibitionKey, parse } from './security/validate';

/**
 * Optional read-only public API for a companion web/mobile app (default origin https://myapp.com).
 * Off unless the encrypted Forge variable EW_PUBLIC_API=on. Auth: Bearer partner API key (bcrypt-verified).
 *   GET ?exhibition=PORTS-1780-1930&extendDays=14
 */

const query = z.object({
  exhibition: exhibitionKey,
  extendDays: z.coerce.number().int().min(-365).max(365).default(0),
});

function reply(status: number, body: unknown, cors: HeaderMap): WebTriggerResponse {
  return { statusCode: status, headers: { ...SECURITY_HEADERS, ...cors }, body: body === undefined ? '' : JSON.stringify(body) };
}

export function makePublicApi(deps: { keys: ApiKeyStore; run: typeof scenario; env?: NodeJS.ProcessEnv }) {
  return async (req: WebTriggerRequest): Promise<WebTriggerResponse> => {
    const env = deps.env ?? process.env;
    const origin = header(req.headers, 'origin');
    const cors = corsHeaders(origin);
    if (env.EW_PUBLIC_API !== 'on') return reply(404, { error: { code: 'NOT_FOUND', message: 'Not found.' } }, cors);

    // Forge's typed methods omit OPTIONS; handle it in case the platform forwards a preflight.
    if ((req.method as string) === 'OPTIONS') {
      return cors['Access-Control-Allow-Origin'] ? reply(204, undefined, cors) : reply(403, { error: { code: 'FORBIDDEN', message: 'Origin not allowed.' } }, cors);
    }
    // A browser call from an origin outside the allowlist is refused outright (defence in depth beyond CORS).
    if (origin && !cors['Access-Control-Allow-Origin']) return reply(403, { error: { code: 'FORBIDDEN', message: 'Origin not allowed.' } }, cors);
    if (req.method !== 'GET') return reply(405, { error: { code: 'METHOD_NOT_ALLOWED', message: 'Use GET.' } }, cors);

    const auth = await checkApiKey(deps.keys, header(req.headers, 'authorization'));
    if (!auth.ok || !auth.record.scopes.includes('forecast:read')) {
      // Security log: key id and reason only — never the presented secret.
      console.warn(`[public-api] auth failed reason=${auth.ok ? 'scope' : auth.reason} key=${auth.ok ? auth.record.keyId : auth.keyId ?? '-'}`);
      return reply(401, { error: { code: 'UNAUTHORIZED', message: 'Missing or invalid API key.' } }, cors);
    }
    try {
      const q = parse(query, {
        exhibition: req.queryParameters.exhibition?.[0],
        extendDays: req.queryParameters.extendDays?.[0],
      });
      const r = await deps.run(q.exhibition, { extendDays: q.extendDays });
      return reply(200, summarise(r), cors);
    } catch (e) {
      const safe = toSafeError(e, 'public-api');
      const status = safe.error.code === 'INVALID_INPUT' ? 400 : safe.error.code === 'NOT_FOUND' ? 404 : 500;
      return reply(status, safe, cors);
    }
  };
}

export const publicApi = makePublicApi({ keys: new KvsApiKeyStore(), run: scenario });
