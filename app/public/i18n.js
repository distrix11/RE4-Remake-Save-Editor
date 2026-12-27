'use strict';
// Lightweight client-side localization loaded on demand from /locales/<code>.json.
// Stored in localStorage under 'RE4_lang' ('auto' | any supported language code).
const I18N = (() => {
  const KEY = 'RE4_lang';
  const LANGS = [
    { code: 'en',    name: 'English',            locale: 'en-US', aliases: ['en'],                    kw: 'english' },
    { code: 'ru',    name: 'Русский',            locale: 'ru-RU', aliases: ['ru'],                    kw: 'russian русский' },
    { code: 'hu',    name: 'Magyar',             locale: 'hu-HU', aliases: ['hu'],                    kw: 'hungarian magyar венгерский' },
    { code: 'uk',    name: 'Українська',         locale: 'uk-UA', aliases: ['uk'],                    kw: 'ukrainian українська украинский' },
    { code: 'es',    name: 'Español',            locale: 'es-ES', aliases: ['es'],                    kw: 'spanish español испанский' },
    { code: 'pt-BR', name: 'Português (Brasil)', locale: 'pt-BR', aliases: ['pt-br', 'pt'],           kw: 'portuguese brazil português португальский' },
    { code: 'de',    name: 'Deutsch',            locale: 'de-DE', aliases: ['de'],                    kw: 'german deutsch немецкий' },
    { code: 'fr',    name: 'Français',           locale: 'fr-FR', aliases: ['fr'],                    kw: 'french français французский' },
    { code: 'pl',    name: 'Polski',             locale: 'pl-PL', aliases: ['pl'],                    kw: 'polish polski польский' },
    { code: 'it',    name: 'Italiano',           locale: 'it-IT', aliases: ['it'],                    kw: 'italian italiano итальянский' },
    { code: 'zh-CN', name: '简体中文',            locale: 'zh-CN', aliases: ['zh-cn', 'zh-hans', 'zh'], kw: 'chinese simplified 中文 китайский' },
    { code: 'ja',    name: '日本語',              locale: 'ja-JP', aliases: ['ja'],                    kw: 'japanese 日本語 японский' },
    { code: 'ko',    name: '한국어',              locale: 'ko-KR', aliases: ['ko'],                    kw: 'korean 한국어 корейский' },
    { code: 'tr',    name: 'Türkçe',             locale: 'tr-TR', aliases: ['tr'],                    kw: 'turkish türkçe турецкий' },
  ];

  const STRINGS = Object.create(null);
  const INFLIGHT = Object.create(null);

  function findLang(code) {
    if (!code) return null;
    const lc = String(code).toLowerCase();
    return LANGS.find((l) => l.code.toLowerCase() === lc) || null;
  }

  function detectBrowserLang() {
    const prefs = (Array.isArray(navigator.languages) && navigator.languages.length
      ? navigator.languages
      : [navigator.language || 'en']
    ).map((x) => String(x || '').toLowerCase()).filter(Boolean);
    for (const p of prefs) {
      const exact = LANGS.find((l) => l.aliases.includes(p) || l.code.toLowerCase() === p);
      if (exact) return exact.code;
      const base = p.split('-')[0];
      const byBase = LANGS.find((l) => l.aliases.includes(base));
      if (byBase) return byBase.code;
    }
    return 'en';
  }

  let mode = 'auto';
  try {
    const saved = localStorage.getItem(KEY);
    if (saved && (saved === 'auto' || findLang(saved))) mode = saved === 'auto' ? 'auto' : findLang(saved).code;
  } catch { /* ignore */ }

  function lang() {
    if (mode !== 'auto') {
      const found = findLang(mode);
      if (found) return found.code;
    }
    return detectBrowserLang();
  }

  function loadLang(code) {
    const found = findLang(code);
    const key = found ? found.code : 'en';
    if (STRINGS[key]) return Promise.resolve(STRINGS[key]);
    if (INFLIGHT[key]) return INFLIGHT[key];
    INFLIGHT[key] = fetch('/locales/' + encodeURIComponent(key) + '.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j && typeof j === 'object') STRINGS[key] = j;
        delete INFLIGHT[key];
        return STRINGS[key] || null;
      })
      .catch(() => {
        delete INFLIGHT[key];
        return null;
      });
    return INFLIGHT[key];
  }

  function t(key, vars) {
    const l = lang();
    let s = (STRINGS[l] && STRINGS[l][key]) || (STRINGS.en && STRINGS.en[key]) || key;
    if (vars) for (const [k, v] of Object.entries(vars)) s = s.split('{' + k + '}').join(String(v));
    return s;
  }

  function locale() {
    const found = findLang(lang());
    return found ? found.locale : undefined;
  }

  function applyStatic() {
    document.documentElement.lang = lang();
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const k = el.dataset.i18n;
      const icEl = el.querySelector(':scope > svg.ic');
      el.textContent = t(k);
      if (icEl) el.prepend(icEl);
    });
    document.querySelectorAll('[data-i18n-title]').forEach((el) => { el.title = t(el.dataset.i18nTitle); });
    document.querySelectorAll('[data-i18n-ph]').forEach((el) => { el.placeholder = t(el.dataset.i18nPh); });
  }

  async function setMode(v) {
    const found = v === 'auto' ? null : findLang(v);
    mode = found ? found.code : 'auto';
    try { localStorage.setItem(KEY, mode); } catch { /* ignore */ }
    const sel = document.getElementById('setLang');
    if (sel && sel.value !== mode) sel.value = mode;
    await Promise.all([loadLang('en'), loadLang(lang())]);
    applyStatic();
    if (typeof loadFiles === 'function') loadFiles().catch(() => {});
    if (typeof cur !== 'undefined' && cur && typeof render === 'function') render();
    else if (typeof showStart === 'function') showStart();
  }

  const ready = Promise.all([loadLang('en'), loadLang(lang())]).then(() => {
    if (document.readyState !== 'loading') applyStatic();
  });

  document.addEventListener('DOMContentLoaded', () => {
    ready.then(applyStatic);
  });

  return {
    t,
    lang,
    locale,
    mode: () => mode,
    setMode,
    applyStatic,
    ready,
    languages: () => LANGS.slice(),
  };
})();
const t = I18N.t;
