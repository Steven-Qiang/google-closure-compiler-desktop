/**
 * Renderer entry: wires the editors to the Rust side.
 *
 * `window.__TAURI__` is present because `withGlobalTauri` is enabled in tauri.conf.json, so the
 * page needs no bundler and no npm packages.
 */

const tauri = window.__TAURI__;
const invoke = tauri?.core?.invoke;
const { getLanguage, setLanguage, applyTranslations } = window.I18N;
const msg = window.I18N.t;

/**
 * @param {string} id element id
 * @returns {HTMLElement}
 */
const el = id => document.getElementById(id);

const input = el('input');
const output = el('output');
const status = el('status');
const savings = el('savings');
const compileButton = el('compile');
const languageSelect = el('language');

/**
 * @param {string} message status text
 * @param {string} [tone] one of ok, warn, error
 */
function setStatus(message, tone) {
  status.textContent = message;
  status.className = tone ? tone : 'muted';
}

/**
 * Run an action, reporting any failure in the status bar.
 * @param {() => Promise<void>} action
 */
async function guard(action) {
  try {
    await action();
  } catch (error) {
    setStatus(String(error), 'error');
  }
}

/**
 * @param {string} text source text
 * @returns {string} localised character and line counts
 */
function describe(text) {
  const lines = text.length === 0 ? 0 : text.split('\n').length;
  return msg('stats.counts', { chars: text.length, lines });
}

/**
 * @returns {object} compiler options read from the form
 */
function readOptions() {
  return {
    compilationLevel: el('compilation-level').value,
    warningLevel: el('warning-level').value,
    languageIn: el('language-in').value,
    languageOut: el('language-out').value,
    outputWrapper: el('output-wrapper').value,
  };
}

function refreshStats() {
  el('input-stats').textContent = describe(input.value);
  el('output-stats').textContent = describe(output.value);
}

async function compile() {
  const source = input.value;

  if (source.trim().length === 0) {
    setStatus(msg('status.nothing'), 'warn');
    return;
  }

  compileButton.disabled = true;
  setStatus(msg('status.compiling'));

  try {
    const started = performance.now();
    const result = await invoke('compile', { source, options: readOptions() });
    const elapsed = Math.round(performance.now() - started);

    output.value = result.output ?? '';
    refreshStats();

    const ratio = Math.round((1 - output.value.length / source.length) * 100);
    savings.textContent = msg('stats.savings', { ratio, ms: elapsed });

    if (result.errors?.length) {
      setStatus(result.errors[0], 'warn');
    } else if (!output.value) {
      setStatus(msg('status.empty'), 'warn');
    } else {
      setStatus(msg('status.compiled', { ms: elapsed }), 'ok');
    }
  } catch (error) {
    setStatus(String(error), 'error');
  } finally {
    compileButton.disabled = false;
  }
}

async function openFile() {
  const file = await invoke('open_file');

  if (!file) {
    return;
  }

  input.value = file.content;
  refreshStats();
  setStatus(msg('status.opened', { path: file.path }), 'ok');
}

async function saveFile() {
  const ext = output.value.length > 0 ? 'min.js' : 'js';
  const path = await invoke('save_file', { content: output.value, suggested: `output.${ext}` });

  if (path) {
    setStatus(msg('status.saved', { path }), 'ok');
  }
}

async function copyOutput() {
  if (output.value.length === 0) {
    setStatus(msg('status.nothingToCopy'), 'warn');
    return;
  }

  await invoke('copy_text', { text: output.value });
  setStatus(msg('status.copied'), 'ok');
}

input.addEventListener('input', refreshStats);
compileButton.addEventListener('click', compile);
el('open').addEventListener('click', () => guard(openFile));
el('save').addEventListener('click', () => guard(saveFile));
el('copy').addEventListener('click', () => guard(copyOutput));

languageSelect.addEventListener('change', () => {
  setLanguage(languageSelect.value);
  refreshStats();
  setStatus(msg('status.ready'));
});

document.addEventListener('keydown', (event) => {
  const mod = event.ctrlKey || event.metaKey;

  if (mod && event.key === 'Enter') {
    event.preventDefault();
    compile();
  }

  if (mod && event.key.toLowerCase() === 's') {
    event.preventDefault();
    guard(saveFile);
  }

  if (mod && event.key.toLowerCase() === 'o') {
    event.preventDefault();
    guard(openFile);
  }
});

// Links inside the webview would otherwise navigate the window away from the interface.
document.addEventListener('click', (event) => {
  const link = event.target.closest('a[href^="http"]');

  if (!link) {
    return;
  }

  event.preventDefault();
  guard(() => invoke('open_url', { url: link.href }).then(() => {}));
});

input.value = `function greet(name) {
  const parts = ['Hello', name];
  return parts.join(', ') + '!';
}

console.log(greet('Closure'));
`;

languageSelect.value = getLanguage();
applyTranslations();
refreshStats();
setStatus(msg('status.ready'));

if (invoke) {
  invoke('compiler_version')
    .then((version) => { el('version').textContent = msg('version.compiler', { version }); })
    .catch(() => { el('version').textContent = msg('version.unavailable'); });
} else {
  setStatus(msg('status.bridgeMissing'), 'error');

  for (const button of document.querySelectorAll('button')) {
    button.disabled = true;
  }
}
