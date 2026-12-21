/**
 * Interface languages: the 28 locales Atlassian Forge supports (forge-supported-locale-codes), plus Arabic.
 * `label` is the language's own name, as Forge lists it. `translator` is the BCP-47 tag the browser's
 * on-device Translator API expects. Arabic is not a Forge locale, so it lives only in this app's own
 * dictionaries and switches the layout to right-to-left.
 *
 * Flags mark the country a variety is usually associated with. Chinese (Traditional) and Arabic are spoken
 * across several countries or territories, so they use a script badge instead of a flag.
 */
export interface LocaleInfo {
  code: string;
  label: string;
  english: string;
  flag?: string;
  glyph?: string;
  dir?: 'rtl';
  translator: string;
}

export const LOCALES: LocaleInfo[] = [
  { code: 'en-US', label: 'English (US)', english: 'English (US)', flag: 'us', translator: 'en' },
  { code: 'en-GB', label: 'English (UK)', english: 'English (UK)', flag: 'gb', translator: 'en' },
  { code: 'ar', label: 'العربية', english: 'Arabic', glyph: 'ع', dir: 'rtl', translator: 'ar' },
  { code: 'zh-CN', label: '中文 (简体)', english: 'Chinese (Simplified)', flag: 'cn', translator: 'zh' },
  { code: 'zh-TW', label: '中文 (繁體)', english: 'Chinese (Traditional)', glyph: '繁', translator: 'zh-Hant' },
  { code: 'cs-CZ', label: 'Čeština', english: 'Czech', flag: 'cz', translator: 'cs' },
  { code: 'da-DK', label: 'Dansk', english: 'Danish', flag: 'dk', translator: 'da' },
  { code: 'nl-NL', label: 'Nederlands', english: 'Dutch', flag: 'nl', translator: 'nl' },
  { code: 'et-EE', label: 'Eesti', english: 'Estonian', flag: 'ee', translator: 'et' },
  { code: 'fi-FI', label: 'Suomi', english: 'Finnish', flag: 'fi', translator: 'fi' },
  { code: 'fr-FR', label: 'Français', english: 'French', flag: 'fr', translator: 'fr' },
  { code: 'de-DE', label: 'Deutsch', english: 'German', flag: 'de', translator: 'de' },
  { code: 'hu-HU', label: 'Magyar', english: 'Hungarian', flag: 'hu', translator: 'hu' },
  { code: 'is-IS', label: 'Íslenska', english: 'Icelandic', flag: 'is', translator: 'is' },
  { code: 'it-IT', label: 'Italiano', english: 'Italian', flag: 'it', translator: 'it' },
  { code: 'ja-JP', label: '日本語', english: 'Japanese', flag: 'jp', translator: 'ja' },
  { code: 'ko-KR', label: '한국어', english: 'Korean', flag: 'kr', translator: 'ko' },
  { code: 'no-NO', label: 'Norsk', english: 'Norwegian', flag: 'no', translator: 'no' },
  { code: 'pl-PL', label: 'Polski', english: 'Polish', flag: 'pl', translator: 'pl' },
  { code: 'pt-BR', label: 'Português (Brasil)', english: 'Portuguese (Brazil)', flag: 'br', translator: 'pt' },
  { code: 'pt-PT', label: 'Português (Portugal)', english: 'Portuguese (Portugal)', flag: 'pt', translator: 'pt' },
  { code: 'ro-RO', label: 'Română', english: 'Romanian', flag: 'ro', translator: 'ro' },
  { code: 'ru-RU', label: 'Русский', english: 'Russian', flag: 'ru', translator: 'ru' },
  { code: 'sk-SK', label: 'Slovenčina', english: 'Slovak', flag: 'sk', translator: 'sk' },
  { code: 'es-ES', label: 'Español', english: 'Spanish', flag: 'es', translator: 'es' },
  { code: 'sv-SE', label: 'Svenska', english: 'Swedish', flag: 'se', translator: 'sv' },
  { code: 'tr-TR', label: 'Türkçe', english: 'Turkish', flag: 'tr', translator: 'tr' },
];

export const DEFAULT_LOCALE = 'en-US';
export const localeInfo = (code: string): LocaleInfo => LOCALES.find((l) => l.code === code) ?? LOCALES[0]!;
export const isLocale = (code: unknown): code is string => typeof code === 'string' && LOCALES.some((l) => l.code === code);

/** Language each live source publishes in, so the UI can say what it is showing and offer a translation. */
export const SOURCE_LANGUAGE: Record<string, string> = { US: 'en', FR: 'fr', KR: 'ko', JP: 'ja', IT: 'it', DE: 'de', CN: 'zh' };
