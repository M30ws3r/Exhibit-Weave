// Inlines the built landing page (landing-build/) into one self-contained HTML file.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const dir = 'landing-build';
const out = process.argv[2] ?? 'ExhibitWeave - access.html';
const mime = { webp: 'image/webp', woff2: 'font/woff2', woff: 'font/woff', svg: 'image/svg+xml', png: 'image/png' };
const assets = readdirSync(join(dir, 'assets'));
const dataUri = (f) => `data:${mime[f.split('.').pop()]};base64,${readFileSync(join(dir, 'assets', f)).toString('base64')}`;
const inlineAssets = (text) => {
  // drop legacy .woff fallbacks (every target browser reads woff2)
  text = text.replace(/,\s*url\(\.?\/?(?:assets\/)?[^)]+\.woff\) format\("woff"\)/g, '');
  for (const f of assets) if (!/\.(js|css)$/.test(f) && text.includes(f)) text = text.split(new RegExp(`(?:\\./)?(?:assets/)?${f.replace(/[.]/g, '\\.')}`)).join(dataUri(f));
  return text;
};
let html = readFileSync(join(dir, 'index.html'), 'utf8');
html = html.replace(/<link rel="stylesheet"[^>]*href="\.\/assets\/([^"]+)"[^>]*>/g, (_, f) => `<style>${inlineAssets(readFileSync(join(dir, 'assets', f), 'utf8'))}</style>`);
html = html.replace(/<script type="module"[^>]*src="\.\/assets\/([^"]+)"[^>]*><\/script>/g, (_, f) => {
  const js = inlineAssets(readFileSync(join(dir, 'assets', f), 'utf8')).replace(/<\/script/gi, '<\\/script');
  return `<script type="module">${js}</script>`;
});
html = html.replace(/<link rel="modulepreload"[^>]*>/g, '');
if (/\.\/assets\//.test(html)) throw new Error('unresolved asset reference left in HTML');
writeFileSync(out, html);
console.log(`${out}: ${(html.length / 1024).toFixed(0)} KB`);
