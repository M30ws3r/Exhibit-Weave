import React, { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n';
import { flagUri } from '../i18n/flags';
import { LOCALES, type LocaleInfo } from '../i18n/locales';

/** Round flag (or a script badge for languages spoken across many countries). Decorative: the name is always beside it. */
export function LocaleBadge({ info, size = 20 }: { info: LocaleInfo; size?: number }) {
  const src = info.flag ? flagUri(info.flag) : undefined;
  return src
    ? <img className="ew-flag" src={src} width={size} height={size} alt="" aria-hidden="true" />
    : <span className="ew-flag ew-flag--glyph" style={{ width: size, height: size, fontSize: size * 0.6 }} aria-hidden="true">{info.glyph}</span>;
}

/** Interface language menu: a listbox of the 28 Forge locales plus Arabic, each in its own name. */
export function LanguageMenu() {
  const { locale, setLocale, t } = useI18n();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (!open) return;
    const i = Math.max(0, LOCALES.findIndex((l) => l.code === locale.code));
    setActive(i);
    requestAnimationFrame(() => {
      list.current?.focus();
      (list.current?.children[i] as HTMLElement | undefined)?.scrollIntoView({ block: 'nearest' });
    });
    const away = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [open, locale.code]);

  const choose = (i: number) => {
    const l = LOCALES[i];
    if (l) setLocale(l.code);
    setOpen(false);
    root.current?.querySelector<HTMLButtonElement>('button')?.focus();
  };
  const move = (i: number) => {
    const n = (i + LOCALES.length) % LOCALES.length;
    setActive(n);
    (list.current?.children[n] as HTMLElement | undefined)?.scrollIntoView({ block: 'nearest' });
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); move(active + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); move(active - 1); }
    else if (e.key === 'Home') { e.preventDefault(); move(0); }
    else if (e.key === 'End') { e.preventDefault(); move(LOCALES.length - 1); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(active); }
    else if (e.key === 'Escape' || e.key === 'Tab') { setOpen(false); }
  };

  return (
    <div className="ew-lang" ref={root}>
      <button
        type="button"
        className="ew-lang__btn"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${t('lang.label')}: ${locale.label}`}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => { if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); } }}
      >
        <LocaleBadge info={locale} />
        <span lang={locale.code}>{locale.label}</span>
        <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="M2 3.5l3 3 3-3" stroke="currentColor" strokeWidth="1.4" fill="none" /></svg>
      </button>
      {open && (
        <ul
          ref={list}
          className="ew-lang__list"
          role="listbox"
          tabIndex={-1}
          aria-label={t('lang.label')}
          aria-activedescendant={`ew-lang-${LOCALES[active]?.code}`}
          onKeyDown={onKey}
        >
          {LOCALES.map((l, i) => (
            <li
              key={l.code}
              id={`ew-lang-${l.code}`}
              role="option"
              aria-selected={l.code === locale.code}
              data-active={i === active}
              onPointerEnter={() => setActive(i)}
              onClick={() => choose(i)}
            >
              <LocaleBadge info={l} />
              <span lang={l.code} dir={l.dir ?? 'ltr'}>{l.label}</span>
              {l.code === locale.code && <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 6.5l2.5 2.5L10 3.5" stroke="currentColor" strokeWidth="1.6" fill="none" /></svg>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
