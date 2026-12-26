import { formatKoreanTemplate } from './josa.js';

export class I18n {
  constructor(bundles, defaultLang = 'ko') {
    this.bundles = bundles;
    this.lang = defaultLang;
    this.listeners = new Set();
  }

  setLang(lang) {
    if (!this.bundles[lang]) return;
    this.lang = lang;
    for (const fn of this.listeners) fn(lang);
  }

  toggleLang() {
    this.setLang(this.lang === 'ko' ? 'en' : 'ko');
    return this.lang;
  }

  onChange(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  t(key, params = {}) {
    const table = this.bundles[this.lang] || this.bundles.ko;
    const fallback = this.bundles.ko;
    const raw = table[key] ?? fallback[key] ?? key;
    return formatKoreanTemplate(raw, params);
  }
}
