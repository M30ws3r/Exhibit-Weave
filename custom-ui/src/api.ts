import { invoke, router } from '@forge/bridge';
import type { Catalog, CountryCode, ExhibitionSummary, ScenarioResult, SourceResult, SubstituteResult } from './types';

/** Thin wrappers around the existing resolvers. Errors keep the backend's safe message + reference. */

export class ApiError extends Error {
  constructor(readonly ref: string, message: string, readonly code: string) {
    super(message);
  }
}

interface SafeError { error: { code: string; message: string; ref: string } }
const isErr = (x: unknown): x is SafeError => typeof x === 'object' && x !== null && 'error' in x;

async function call<T>(name: string, payload?: Record<string, unknown>): Promise<T> {
  const r = (await invoke(name, payload)) as T | SafeError;
  if (isErr(r)) throw new ApiError(r.error.ref, r.error.message, r.error.code);
  return r;
}

export const api = {
  listExhibitions: () => call<{ exhibitions: ExhibitionSummary[] }>('listExhibitions'),
  catalog: (exhibitionKey: string) => call<Catalog>('objectCatalog', { exhibitionKey }),
  scenario: (exhibitionKey: string, extendDays: number, lateOpeningHours = 0) =>
    call<ScenarioResult>('scenario', { exhibitionKey, extendDays, lateOpeningHours }),
  substitutes: (exhibitionKey: string, slotId: string, extendDays: number) =>
    call<SubstituteResult>('substitutes', { exhibitionKey, slotId, extendDays }),
  createTasks: (exhibitionKey: string, extendDays: number, projectKey: string) =>
    call<{ created: string[] }>('createTasks', { exhibitionKey, extendDays, projectKey }),
  searchWorld: (country: CountryCode, query: string) => call<SourceResult>('searchWorld', { country, query }),
};

/** External pages open through Atlassian's router (the app runs inside a sandboxed iframe). */
export function openExternal(url: string) {
  if (!/^https:\/\//.test(url)) return;
  void router.open(url);
}

/** Small persisted UI preferences; storage can be unavailable in some iframe contexts. */
export const prefs = {
  get(key: string): string | null {
    try { return window.localStorage.getItem(`ew:${key}`); } catch { return null; }
  },
  set(key: string, value: string) {
    try { window.localStorage.setItem(`ew:${key}`, value); } catch { /* ignore */ }
  },
};
