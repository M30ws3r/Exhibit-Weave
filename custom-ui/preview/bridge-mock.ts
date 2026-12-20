/* Preview-only stand-in for @forge/bridge (vite --mode preview). Serves engine-generated fixtures. */
import fixtures from './fixtures.json';

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));
type F = typeof fixtures;
const f = fixtures as F & { scenarios: Record<string, unknown> };

export async function invoke(name: string, payload?: Record<string, unknown>): Promise<unknown> {
  await delay(120);
  switch (name) {
    case 'listExhibitions': return { exhibitions: [{ key: f.catalog.exhibition.key, title: f.catalog.exhibition.title, start: f.catalog.exhibition.start, end: f.catalog.exhibition.end }] };
    case 'objectCatalog': return f.catalog;
    case 'scenario': return f.scenarios[String(payload?.extendDays ?? 0)] ?? f.scenarios['14'];
    case 'substitutes': return f.subs;
    case 'searchWorld': return f.world;
    case 'createTasks': return { created: ['EXH-101', 'EXH-102'] };
    default: return { error: { code: 'NOT_FOUND', message: 'Not in preview', ref: 'preview' } };
  }
}
export const router = { open: async (u: string) => console.log('router.open', u) };
export const rovo = { isEnabled: async () => true, open: async (p: unknown) => console.log('rovo.open', p) };
