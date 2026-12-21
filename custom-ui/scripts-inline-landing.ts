// Inlines a built page (landing-build/ by default, or the folder given second) into one self-contained HTML file.
// Runs with Node's built-in TypeScript support: node --experimental-strip-types scripts-inline-landing.ts
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const out: string = process.argv[2] ?? 'ExhibitWeave - access.html';
const dir: string = process.argv[3] ?? 'landing-build';
const mime: Record<string, string> = { webp: 'image/webp', woff2: 'font/woff2', woff: 'font/woff', svg: 'image/svg+xml', png: 'image/png' };
const assets: string[] = readdirSync(join(dir, 'assets'));

const dataUri = (file: string): string => {
  const type = mime[file.split('.').pop() ?? ''];
  if (!type) throw new Error(`no MIME type for ${file}`);
  return `data:${type};base64,${readFileSync(join(dir, 'assets', file)).toString('base64')}`;
};

const inlineAssets = (text: string): string => {
  // drop legacy .woff fallbacks (every target browser reads woff2)
  let result = text.replace(/,\s*url\(\.?\/?(?:assets\/)?[^)]+\.woff\) format\("woff"\)/g, '');
  for (const file of assets) {
    if (/\.(js|css)$/.test(file) || !result.includes(file)) continue;
    result = result.split(new RegExp(`(?:\\./)?(?:assets/)?${file.replace(/[.]/g, '\\.')}`)).join(dataUri(file));
  }
  return result;
};

let html: string = readFileSync(join(dir, 'index.html'), 'utf8');
html = html.replace(/<link rel="stylesheet"[^>]*href="\.\/assets\/([^"]+)"[^>]*>/g, (_m: string, file: string) =>
  `<style>${inlineAssets(readFileSync(join(dir, 'assets', file), 'utf8'))}</style>`);
html = html.replace(/<script type="module"[^>]*src="\.\/assets\/([^"]+)"[^>]*><\/script>/g, (_m: string, file: string) => {
  const js = inlineAssets(readFileSync(join(dir, 'assets', file), 'utf8')).replace(/<\/script/gi, '<\\/script');
  return `<script type="module">${js}</script>`;
});
html = html.replace(/<link rel="modulepreload"[^>]*>/g, '');
// Favicon from the build root (public/), so the single file makes no request for it.
html = html.replace(/<link rel="icon"([^>]*)href="\.\/([^"\/]+\.svg)"([^>]*)>/g, (_m: string, a: string, file: string, b: string) => {
  try {
    return `<link rel="icon"${a}href="data:image/svg+xml;base64,${readFileSync(join(dir, file)).toString('base64')}"${b}>`;
  } catch {
    return '';
  }
});
if (/\.\/assets\//.test(html)) throw new Error('unresolved asset reference left in HTML');
writeFileSync(out, html);
console.log(`${out}: ${(html.length / 1024).toFixed(0)} KB`);
