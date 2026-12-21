import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { prefs } from '../api';
import en from './messages/en-US.json';
import { DEFAULT_LOCALE, isLocale, localeInfo, type LocaleInfo } from './locales';

export type MessageKey = keyof typeof en;
type Messages = Partial<Record<MessageKey, string>>;
type Params = Record<string, string | number>;

// en-US ships with the app; other languages load on first use (one small chunk each).
const loaders = import.meta.glob<Messages>(['./messages/*.json', '!./messages/en-US.json'], { import: 'default' });

const fill = (s: string, p?: Params) => (p ? s.replace(/\{(\w+)\}/g, (m, k: string) => (k in p ? String(p[k]) : m)) : s);

export interface I18n {
  locale: LocaleInfo;
  setLocale: (code: string) => void;
  /** Translated UI text; falls back to English for any key a dictionary lacks. */
  t: (key: MessageKey, params?: Params) => string;
  /** Whole numbers in the reader's format (1,000 · 1.000 · 1 000), always in Latin digits. */
  fmt: (n: number) => string;
  time: (d: Date) => string;
}

const Ctx = createContext<I18n | null>(null);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [code, setCode] = useState<string>(() => { const c = prefs.get('locale'); return isLocale(c) ? c : DEFAULT_LOCALE; });
  const [dict, setDict] = useState<Messages>(en);

  useEffect(() => {
    let live = true;
    const load = loaders[`./messages/${code}.json`];
    if (code === DEFAULT_LOCALE || !load) setDict(en);
    else load().then((m) => { if (live) setDict(m); }).catch(() => { if (live) setDict(en); });
    const info = localeInfo(code);
    document.documentElement.lang = code;
    document.documentElement.dir = info.dir ?? 'ltr';
    return () => { live = false; };
  }, [code]);

  const setLocale = useCallback((c: string) => { if (isLocale(c)) { setCode(c); prefs.set('locale', c); } }, []);

  const value = useMemo<I18n>(() => {
    const nf = new Intl.NumberFormat(code, { maximumFractionDigits: 0, numberingSystem: 'latn' } as Intl.NumberFormatOptions);
    return {
      locale: localeInfo(code),
      setLocale,
      t: (key, params) => fill(dict[key] ?? en[key] ?? key, params),
      fmt: (n) => nf.format(Math.round(n)),
      time: (d) => d.toLocaleTimeString(code, { hour: '2-digit', minute: '2-digit', numberingSystem: 'latn' } as Intl.DateTimeFormatOptions),
    };
  }, [code, dict, setLocale]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useI18n(): I18n {
  const v = useContext(Ctx);
  if (!v) throw new Error('useI18n outside I18nProvider');
  return v;
}

// ---------------------------------------------------------------------------------------------
// Backend text. The engine and the open-data sources answer in English template sentences; the
// numbers, dates and names in them are the backend's own values. These patterns re-word known
// templates in the reader's language, and anything unrecognised is shown exactly as received.
// ---------------------------------------------------------------------------------------------

type T = I18n['t'];

const VOCAB: Record<string, MessageKey> = {
  'port cities': 'v.theme.portCities', trade: 'v.theme.trade', modernisation: 'v.theme.modernisation', industry: 'v.theme.industry',
  'everyday life': 'v.theme.everydayLife', guilds: 'v.theme.guilds', 'record keeping': 'v.theme.recordKeeping', 'consumer culture': 'v.theme.consumerCulture',
  anchor: 'v.role.anchor', context: 'v.role.context', evidence: 'v.role.evidence',
  'works-on-paper': 'v.family.worksOnPaper', 'paper-text': 'v.family.paperText', photographic: 'v.family.photographic', textile: 'v.family.textile', painting: 'v.family.painting',
  watercolor: 'v.medium.watercolor', drawing: 'v.medium.drawing', print: 'v.medium.print', manuscript: 'v.medium.manuscript', document: 'v.medium.document',
  'rare-book': 'v.medium.rareBook', photograph: 'v.medium.photograph', costume: 'v.medium.costume', oil: 'v.medium.oil',
  available: 'v.status.available', on_display: 'v.status.onDisplay', on_loan: 'v.status.onLoan', resting: 'v.status.resting',
  chronological: 'v.order.chronological', thematic: 'v.order.thematic',
};

/** A catalogue term (theme, role, medium, status…) in the reader's language; unknown terms stay as stored. */
export const term = (t: T, word: string): string => {
  const k = VOCAB[word.toLowerCase()];
  return k ? t(k) : word;
};
export const terms = (t: T, words: string[]): string => words.map((w) => term(t, w)).join(t('list.sep'));

const PATTERNS: Array<[RegExp, (t: T, m: RegExpMatchArray) => string]> = [
  [/^Dimming to (\d+) lx keeps the whole plan inside budget \(viewing floor (\d+) lx\)\.$/, (t, m) => t('be.dim', { lux: m[1]!, floor: m[2]! })],
  [/^Object can stay until (\S+); a substitute covers the rest of the run\.$/, (t, m) => t('be.split', { date: m[1]! })],
  [/^Not enough budget left for a meaningful share of the run\.$/, (t) => t('be.substitute')],
  [/^Shares themes: (.+)$/, (t, m) => t('be.sharesThemes', { themes: terms(t, m[1]!.split(', ')) })],
  [/^Period (\d+)–(\d+) \(original (\d+)–(\d+)\)$/, (t, m) => t('be.period', { from: m[1]!, to: m[2]!, oFrom: m[3]!, oTo: m[4]! })],
  [/^Can play the "(.+)" role in the story$/, (t, m) => t('be.role', { role: term(t, m[1]!) })],
  [/^Same material family \((.+)\)$/, (t, m) => t('be.family', { family: term(t, m[1]!) })],
  [/^Uses (\d+)% of its own budget at (\d+) lx$/, (t, m) => t('be.uses', { pct: m[1]!, lux: m[2]! })],
  // Open-data source notes shown on Exhibitions Worldwide
  [/^No current exhibitions found in the Paris listing right now\.$/, (t) => t('be.note.parisEmpty')],
  [/^Dataset filters rejected \((\d+)\); schema may have changed\.$/, (t, m) => t('be.note.parisSchema', { status: m[1]! })],
  [/^Set the encrypted Forge variable (EW_[A-Z_]+)\.$/, (t, m) => t('be.note.setVariable', { name: m[1]! })],
  [/^Service key not accepted yet/, (t) => t('be.note.krKeyPending')],
  [/^Daily or per-second call limit reached\.$/, (t) => t('be.note.krLimit')],
  [/^Provider returned an error\.$/, (t) => t('be.note.providerError')],
  [/^Left out of the search \(no match in this source's language\): (.+)$/, (t, m) => t('be.note.leftOut', { words: m[1]! })],
  [/^No word in this source's language for: (.+)\. Showing all current exhibitions\.$/, (t, m) => t('be.note.noWord', { words: m[1]! })],
  [/^No current or upcoming exhibitions matched — showing the most recent past exhibitions for reference\.$/, (t) => t('ww.noLive')],
  [/^This open-data service did not respond just now\. Try again in a moment\.$/, (t) => t('be.note.noResponse')],
  [/^Live lookups run inside Jira\. This offline demo includes a snapshot of United States results only\.$/, (t) => t('be.note.demoUsOnly')],
  [/^Offline demo: results captured from the live lookup on (\S+)\. Inside Jira this search is live\.$/, (t, m) => t('be.note.demoSnapshot', { date: m[1]! })],
  // Safe errors from the resolvers and the offline demo
  [/^Some inputs are not valid\.$/, (t) => t('be.err.invalid')],
  [/^You do not have access to this\.$/, (t) => t('be.err.forbidden')],
  [/^Not found\.$/, (t) => t('be.err.notFound')],
  [/^Something went wrong\. Quote the reference if you contact support\.$/, (t) => t('be.err.internal')],
  [/^Offline demo: no Jira tasks were created\./, (t) => t('be.err.demoTasks')],
  [/^Not available in the offline demo\.$/, (t) => t('be.err.demoNA')],
];

export function backendText(t: T, text: string): string {
  for (const [re, f] of PATTERNS) {
    const m = text.match(re);
    if (m) return f(t, m);
  }
  return text;
}
