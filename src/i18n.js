/**
 * Bilingual interface strings. Kept as a plain script so the page needs no bundler.
 *
 * Everything lives inside an IIFE so the helper names (t, getLanguage, …) stay local; only
 * `window.I18N` is exposed. Declaring them globally would clash with the same names destructured in
 * main.js and take the whole script down with a SyntaxError.
 */

(() => {
  const MESSAGES = {
    en: {
      'app.title': 'Closure Compiler',
      'action.open': 'Open',
      'action.save': 'Save',
      'action.copy': 'Copy output',
      'action.compile': 'Compile',
      'label.input': 'Input',
      'label.output': 'Output',
      'label.compilationLevel': 'Compilation level',
      'label.warningLevel': 'Warning level',
      'label.languageIn': 'Language in',
      'label.languageOut': 'Language out',
      'label.outputWrapper': 'Output wrapper',
      'placeholder.input': '// Paste JavaScript here',
      'placeholder.output': 'Compiled output',
      'stats.counts': '{chars} chars · {lines} lines',
      'stats.savings': '{ratio}% smaller · {ms} ms',
      'status.ready': 'Ready',
      'status.compiling': 'Compiling…',
      'status.compiled': 'Compiled in {ms} ms',
      'status.nothing': 'Nothing to compile',
      'status.empty': 'Compiled to nothing — check the compilation level',
      'status.copied': 'Copied to clipboard',
      'status.nothingToCopy': 'Nothing to copy',
      'status.opened': 'Opened {path}',
      'status.saved': 'Saved {path}',
      'status.bridgeMissing': 'Tauri bridge is not available',
      'version.compiler': 'Compiler {version}',
      'version.unavailable': 'Compiler unavailable',
    },
    zh: {
      'app.title': 'Closure Compiler',
      'action.open': '打开',
      'action.save': '保存',
      'action.copy': '复制结果',
      'action.compile': '编译',
      'label.input': '输入',
      'label.output': '输出',
      'label.compilationLevel': '压缩等级',
      'label.warningLevel': '警告等级',
      'label.languageIn': '输入语言',
      'label.languageOut': '输出语言',
      'label.outputWrapper': '输出包裹',
      'placeholder.input': '// 在此粘贴 JavaScript',
      'placeholder.output': '编译结果',
      'stats.counts': '{chars} 字符 · {lines} 行',
      'stats.savings': '减小 {ratio}% · {ms} 毫秒',
      'status.ready': '就绪',
      'status.compiling': '编译中…',
      'status.compiled': '编译耗时 {ms} 毫秒',
      'status.nothing': '没有可编译的内容',
      'status.empty': '编译结果为空 — 检查压缩等级',
      'status.copied': '已复制到剪贴板',
      'status.nothingToCopy': '没有可复制的内容',
      'status.opened': '已打开 {path}',
      'status.saved': '已保存 {path}',
      'status.bridgeMissing': 'Tauri 桥接不可用',
      'version.compiler': '编译器 {version}',
      'version.unavailable': '编译器不可用',
    },
  };

  const STORAGE_KEY = 'closure-compiler-language';

  /**
   * Pick the initial language: saved choice, then the system locale, then English.
   * @returns {string} language code
   */
  function initialLanguage() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);

      if (saved && MESSAGES[saved]) {
        return saved;
      }
    }
    catch {
      // localStorage can be unavailable on file:// origins.
    }

    return navigator.language.toLowerCase().startsWith('zh') ? 'zh' : 'en';
  }

  let currentLanguage = initialLanguage();

  /**
   * @returns {string} active language code
   */
  function getLanguage() {
    return currentLanguage;
  }

  /**
   * @param {string} language language code
   */
  function setLanguage(language) {
    if (!MESSAGES[language]) {
      return;
    }

    currentLanguage = language;

    try {
      localStorage.setItem(STORAGE_KEY, language);
    }
    catch {
      // Persisting the choice is best-effort.
    }

    applyTranslations();
  }

  /**
   * Look up a string and fill in its placeholders.
   * @param {string} key message key
   * @param {Record<string, string|number>} [values] placeholder values
   * @returns {string} translated text
   */
  function t(key, values = {}) {
    const template = MESSAGES[currentLanguage]?.[key] ?? MESSAGES.en[key] ?? key;

    return template.replace(/\{(\w+)\}/g, (match, name) => (name in values ? String(values[name]) : match));
  }

  /**
   * Fill every element carrying a data-i18n attribute.
   */
  function applyTranslations() {
    document.documentElement.lang = currentLanguage === 'zh' ? 'zh-CN' : 'en';

    for (const element of document.querySelectorAll('[data-i18n]')) {
      element.textContent = t(element.dataset.i18n);
    }

    for (const element of document.querySelectorAll('[data-i18n-placeholder]')) {
      element.placeholder = t(element.dataset.i18nPlaceholder);
    }
  }

  window.I18N = { getLanguage, setLanguage, t, applyTranslations };
})();
