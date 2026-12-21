import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * On-device translation of live open-data text (exhibition titles and venues) with the browser's
 * built-in Translator API (Chrome desktop 138+). The language model runs locally: no key, no cost,
 * and the text never leaves the device. Where the API is missing or blocked (other browsers, or an
 * iframe without permission, as inside Jira) the feature reports 'unavailable' and the page keeps
 * the original wording. Inside Jira, Rovo does the translating instead.
 */

type Availability = 'unavailable' | 'downloadable' | 'downloading' | 'available';
interface TranslatorInstance { translate(text: string): Promise<string>; destroy?: () => void }
interface TranslatorApi {
  availability(o: { sourceLanguage: string; targetLanguage: string }): Promise<Availability>;
  create(o: { sourceLanguage: string; targetLanguage: string; monitor?: (m: EventTarget) => void }): Promise<TranslatorInstance>;
}

const api = (): TranslatorApi | undefined => {
  try { return (globalThis as unknown as { Translator?: TranslatorApi }).Translator; } catch { return undefined; }
};

/** 'zh-Hant' and 'zh' are different targets; 'pt' covers both Portuguese locales. */
export const sameLanguage = (a: string, b: string) => a === b || (a.split('-')[0] === b.split('-')[0] && !a.includes('Hant') && !b.includes('Hant'));

export type DeviceState = 'unavailable' | 'ready' | 'downloading' | 'translating' | 'done' | 'error';

export function useDeviceTranslation(texts: string[], source: string | undefined, target: string) {
  const [state, setState] = useState<DeviceState>('unavailable');
  const [progress, setProgress] = useState(0);
  const [map, setMap] = useState<Map<string, string>>(new Map());
  const [showOriginal, setShowOriginal] = useState(false);
  const [via, setVia] = useState<'device' | 'gemini'>();
  const run = useRef(0);
  const key = texts.join('\u0001');

  // A new result list or a new language starts from the original text again.
  useEffect(() => {
    run.current++;
    setMap(new Map()); setShowOriginal(false); setProgress(0); setVia(undefined);
    const T = api();
    if (!T || !source || sameLanguage(source, target) || texts.length === 0) { setState('unavailable'); return; }
    let live = true;
    T.availability({ sourceLanguage: source, targetLanguage: target })
      .then((a) => { if (live) setState(a === 'unavailable' ? 'unavailable' : 'ready'); })
      .catch(() => { if (live) setState('unavailable'); });
    return () => { live = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, source, target]);

  const translate = useCallback(async () => {
    const T = api();
    if (!T || !source) return;
    const id = ++run.current;
    try {
      setState('downloading');
      const tr = await T.create({
        sourceLanguage: source,
        targetLanguage: target,
        monitor: (m) => m.addEventListener('downloadprogress', (e) => setProgress(Math.round(((e as ProgressEvent).loaded ?? 0) * 100))),
      });
      setState('translating');
      const out = new Map<string, string>();
      for (const s of new Set(texts)) {
        if (id !== run.current) { tr.destroy?.(); return; }
        out.set(s, (await tr.translate(s)).slice(0, 300));
      }
      tr.destroy?.();
      if (id === run.current) { setMap(out); setVia('device'); setState('done'); }
    } catch {
      if (id === run.current) setState('error');
    }
  }, [source, target, texts]);

  /** Translations made elsewhere (the demo's bring-your-own-key Gemini option). */
  const apply = useCallback((m: Map<string, string>) => { run.current++; setMap(m); setVia('gemini'); setShowOriginal(false); }, []);

  const shown = useCallback((s: string) => (showOriginal ? s : map.get(s) ?? s), [map, showOriginal]);
  return { state, progress, translate, apply, via, shown, translated: map.size > 0, showOriginal, setShowOriginal };
}

/**
 * A search keyword in the source's language, translated on this device (Translator API; language picked by
 * the LanguageDetector API when present, else the interface language). Returns the keyword unchanged when
 * the browser has no translator or the pair is not supported. Used only after the server's art-term
 * glossary found nothing, so known terms keep their curated translation.
 */
export async function translateKeyword(text: string, target: string | undefined, uiLang: string): Promise<string> {
  const q = text.trim();
  const T = api();
  if (!q || !target || !T) return q;
  try {
    let source = uiLang;
    const LD = (globalThis as unknown as { LanguageDetector?: { create(): Promise<{ detect(s: string): Promise<Array<{ detectedLanguage: string; confidence: number }>>; destroy?: () => void }> } }).LanguageDetector;
    if (LD) {
      const d = await LD.create();
      const best = (await d.detect(q))[0];
      d.destroy?.();
      if (best && best.confidence >= 0.5 && best.detectedLanguage !== 'und') source = best.detectedLanguage;
    }
    if (sameLanguage(source, target)) return q;
    if ((await T.availability({ sourceLanguage: source, targetLanguage: target })) === 'unavailable') return q;
    const tr = await T.create({ sourceLanguage: source, targetLanguage: target });
    const out = (await tr.translate(q)).trim().slice(0, 80);
    tr.destroy?.();
    return out || q;
  } catch {
    return q;
  }
}
