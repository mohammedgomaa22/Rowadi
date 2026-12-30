import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');

export function normalizeLocale(value) {
  const raw = String(value || 'ar').toLowerCase();
  return raw.startsWith('en') ? 'en' : 'ar';
}

export function getBuildLocale(mode) {
  if (process.env.ROWADI_LOCALE) return normalizeLocale(process.env.ROWADI_LOCALE);
  if (mode) return normalizeLocale(mode === 'en' ? 'en' : 'ar');
  return 'ar';
}

export function loadLocaleMessages(locale = 'ar') {
  const file = resolve(ROOT, 'src/locales', `${normalizeLocale(locale)}.json`);
  return JSON.parse(readFileSync(file, 'utf8'));
}

export function t(messages, key) {
  return key.split('.').reduce((acc, part) => {
    if (acc && typeof acc === 'object' && part in acc) return acc[part];
    return undefined;
  }, messages);
}

export function applyI18nToHtml(html, locale = 'ar') {
  const normalized = normalizeLocale(locale);
  const messages = loadLocaleMessages(normalized);
  const dir = normalized === 'en' ? 'ltr' : 'rtl';

  return html
    .replace(/<html\b([^>]*)>/i, (_full, attrs) => {
      const next = attrs
        .replace(/\slang=(["'])[\s\S]*?\1/i, '')
        .replace(/\sdir=(["'])[\s\S]*?\1/i, '')
        .replace(/\sdata-locale=(["'])[\s\S]*?\1/i, '');
      return `<html lang="${normalized}" dir="${dir}" data-locale="${normalized}"${next}>`;
    })
    .replace(/\{\{t:([a-z0-9_.]+)\}\}/gi, (_full, key) => {
      const value = t(messages, key);
      if (typeof value !== 'string') {
        throw new Error(`[i18n] Missing key "${key}" for locale "${normalized}"`);
      }
      return value;
    });
}
