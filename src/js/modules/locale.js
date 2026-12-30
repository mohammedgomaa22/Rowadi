/* Locale / direction helpers — AR default, EN structure ready */

export function getDocumentLocale() {
  const lang = (document.documentElement.lang || 'ar').toLowerCase();
  return lang.startsWith('en') ? 'en' : 'ar';
}

export function applyDocumentDirection(locale = getDocumentLocale()) {
  const root = document.documentElement;
  const isEnglish = locale === 'en';

  root.lang = isEnglish ? 'en' : 'ar';
  root.dir = isEnglish ? 'ltr' : 'rtl';
  root.dataset.locale = isEnglish ? 'en' : 'ar';
}

export function initLocale() {
  applyDocumentDirection(getDocumentLocale());
}
