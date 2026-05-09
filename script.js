/* ═══════════════════════════════════════════════════════════
   To-Do List Life Dashboard  –  script.js
   Vanilla JS · LocalStorage · No frameworks
   ═══════════════════════════════════════════════════════════ */

'use strict';

/* ──────────────────────────────────────────
   STORAGE HELPERS
   ────────────────────────────────────────── */

const store = {
  get(key, fallback = null) {
    try {
      const raw = localStorage.getItem(key);
      return raw !== null ? JSON.parse(raw) : fallback;
    } catch { return fallback; }
  },
  set(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }
};

/* ──────────────────────────────────────────
   THEME
   ────────────────────────────────────────── */

const btnTheme = document.getElementById('btn-theme');

function applyTheme(dark) {
  document.documentElement.setAttribute('data-theme', dark ? 'dark' : '');
  btnTheme.textContent = dark ? '☀️' : '🌙';
  btnTheme.title = dark ? 'Switch to light mode' : 'Switch to dark mode';
}

let isDark = store.get('theme-dark', false);
applyTheme(isDark);

btnTheme.addEventListener('click', () => {
  isDark = !isDark;
  store.set('theme-dark', isDark);
  applyTheme(isDark);
});

/* ──────────────────────────────────────────
   SETTINGS MODAL
   ────────────────────────────────────────── */

const settingsModal   = document.getElementById('settings-modal');
const btnSettings     = document.getElementById('btn-settings');
const btnSaveSettings = document.getElementById('btn-save-settings');
const btnCloseSettings= document.getElementById('btn-close-settings');
const inputUsername   = document.getElementById('input-username');
const inputPomodoro   = document.getElementById('input-pomodoro');

function openSettings() {
  inputUsername.value = store.get('username', '');
  inputPomodoro.value = store.get('pomodoro-minutes', 25);
  settingsModal.classList.remove('hidden');
  inputUsername.focus();
}

function closeSettings() {
  settingsModal.classList.add('hidden');
}

btnSettings.addEventListener('click', openSettings);
btnCloseSettings.addEventListener('click', closeSettings);

settingsModal.addEventListener('click', (e) => {
  if (e.target === settingsModal) closeSettings();
});

btnSaveSettings.addEventListener('click', () => {
  const name = inputUsername.value.trim();
  const mins = Math.max(1, Math.min(120, parseInt(inputPomodoro.value, 10) || 25));

  store.set('username', name);
  store.set('pomodoro-minutes', mins);

  updateGreeting();
  resetTimer();          // apply new duration
  closeSettings();
});

/* ──────────────────────────────────────────
   GREETING  &  CLOCK
   ────────────────────────────────────────── */

const greetingText = document.getElementById('greeting-text');
const datetimeText = document.getElementById('datetime-text');

const DAYS   = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const MONTHS = ['January','February','March','April','May','June',
                'July','August','September','October','November','December'];

function getGreetingPhrase(hour) {
  if (hour >= 5  && hour < 12) return 'Good morning';
  if (hour >= 12 && hour < 17) return 'Good afternoon';
  if (hour >= 17 && hour < 21) return 'Good evening';
  return 'Good night';
}

function pad2(n) { return String(n).padStart(2, '0'); }

function updateGreeting() {
  const now  = new Date();
  const hour = now.getHours();
  const name = store.get('username', '');
  const phrase = getGreetingPhrase(hour);

  greetingText.textContent = name ? `${phrase}, ${name}! 👋` : `${phrase}! 👋`;

  const timeStr = `${pad2(hour)}:${pad2(now.getMinutes())}:${pad2(now.getSeconds())}`;
  const dateStr = `${DAYS[now.getDay()]}, ${MONTHS[now.getMonth()]} ${now.getDate()}, ${now.getFullYear()}`;
  datetimeText.textContent = `${timeStr}  ·  ${dateStr}`;
}

updateGreeting();
setInterval(updateGreeting, 1000);

/* ──────────────────────────────────────────
   FOCUS TIMER  (Pomodoro)
   ────────────────────────────────────────── */

const timerDisplay = document.getElementById('timer-display');
const btnStart     = document.getElementById('btn-start');
const btnStop      = document.getElementById('btn-stop');
const btnReset     = document.getElementById('btn-reset');

let timerInterval  = null;
let secondsLeft    = 0;

function getTotalSeconds() {
  return (store.get('pomodoro-minutes', 25)) * 60;
}

function formatTime(secs) {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${pad2(m)}:${pad2(s)}`;
}

function renderTimer() {
  timerDisplay.textContent = formatTime(secondsLeft);
}

function resetTimer() {
  clearInterval(timerInterval);
  timerInterval = null;
  secondsLeft = getTotalSeconds();
  renderTimer();
  btnStart.disabled = false;
}

resetTimer();

btnStart.addEventListener('click', () => {
  if (timerInterval) return;
  if (secondsLeft <= 0) secondsLeft = getTotalSeconds();

  timerInterval = setInterval(() => {
    secondsLeft--;
    renderTimer();
    if (secondsLeft <= 0) {
      clearInterval(timerInterval);
      timerInterval = null;
      timerDisplay.textContent = '00:00';
      // Simple audio cue via Web Audio API (no external file needed)
      try {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.frequency.value = 880;
        gain.gain.setValueAtTime(0.4, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.2);
        osc.start(ctx.currentTime);
        osc.stop(ctx.currentTime + 1.2);
      } catch (_) { /* audio not available */ }
    }
  }, 1000);
});

btnStop.addEventListener('click', () => {
  clearInterval(timerInterval);
  timerInterval = null;
});

btnReset.addEventListener('click', resetTimer);

/* ──────────────────────────────────────────
   TO-DO LIST
   ────────────────────────────────────────── */

const todoInput   = document.getElementById('todo-input');
const btnAddTodo  = document.getElementById('btn-add-todo');
const todoListEl  = document.getElementById('todo-list');

// Edit modal
const editModal      = document.getElementById('edit-modal');
const editInput      = document.getElementById('edit-input');
const btnSaveEdit    = document.getElementById('btn-save-edit');
const btnCancelEdit  = document.getElementById('btn-cancel-edit');
let   editingId      = null;

function loadTodos() { return store.get('todos', []); }
function saveTodos(todos) { store.set('todos', todos); }

function renderTodos() {
  const todos = loadTodos();
  todoListEl.innerHTML = '';

  if (todos.length === 0) {
    todoListEl.innerHTML = '<li style="color:var(--text-muted);font-size:.88rem;padding:6px 2px;">No tasks yet. Add one above!</li>';
    return;
  }

  todos.forEach((task) => {
    const li = document.createElement('li');
    li.className = 'todo-item' + (task.done ? ' done' : '');
    li.dataset.id = task.id;

    li.innerHTML = `
      <input type="checkbox" class="todo-checkbox" aria-label="Mark done" ${task.done ? 'checked' : ''} />
      <span class="todo-text">${escapeHtml(task.text)}</span>
      <div class="todo-actions">
        <button class="btn-secondary" style="padding:4px 8px;font-size:.8rem;" data-action="edit"   aria-label="Edit task">✏️</button>
        <button class="btn-danger"                                              data-action="delete" aria-label="Delete task">🗑</button>
      </div>`;

    todoListEl.appendChild(li);
  });
}

todoListEl.addEventListener('change', (e) => {
  if (!e.target.classList.contains('todo-checkbox')) return;
  const id = e.target.closest('.todo-item').dataset.id;
  const todos = loadTodos().map(t => t.id === id ? { ...t, done: e.target.checked } : t);
  saveTodos(todos);
  renderTodos();
});

todoListEl.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-action]');
  if (!btn) return;
  const id = btn.closest('.todo-item').dataset.id;

  if (btn.dataset.action === 'delete') {
    saveTodos(loadTodos().filter(t => t.id !== id));
    renderTodos();
  }

  if (btn.dataset.action === 'edit') {
    const task = loadTodos().find(t => t.id === id);
    if (!task) return;
    editingId = id;
    editInput.value = task.text;
    editModal.classList.remove('hidden');
    editInput.focus();
  }
});

function addTodo() {
  const text = todoInput.value.trim();
  if (!text) return;
  const todos = loadTodos();
  todos.push({ id: crypto.randomUUID(), text, done: false });
  saveTodos(todos);
  todoInput.value = '';
  renderTodos();
}

btnAddTodo.addEventListener('click', addTodo);
todoInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') addTodo(); });

// Edit modal actions
btnSaveEdit.addEventListener('click', () => {
  const text = editInput.value.trim();
  if (!text || !editingId) return;
  saveTodos(loadTodos().map(t => t.id === editingId ? { ...t, text } : t));
  editingId = null;
  editModal.classList.add('hidden');
  renderTodos();
});

btnCancelEdit.addEventListener('click', () => {
  editingId = null;
  editModal.classList.add('hidden');
});

editModal.addEventListener('click', (e) => {
  if (e.target === editModal) { editingId = null; editModal.classList.add('hidden'); }
});

editInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') btnSaveEdit.click(); });

renderTodos();

/* ──────────────────────────────────────────
   QUICK LINKS
   ────────────────────────────────────────── */

const linkNameInput  = document.getElementById('link-name-input');
const linkUrlInput   = document.getElementById('link-url-input');
const btnAddLink     = document.getElementById('btn-add-link');
const linksContainer = document.getElementById('links-container');

function loadLinks() { return store.get('quick-links', []); }
function saveLinks(links) { store.set('quick-links', links); }

function renderLinks() {
  const links = loadLinks();
  linksContainer.innerHTML = '';

  if (links.length === 0) {
    linksContainer.innerHTML = '<span style="color:var(--text-muted);font-size:.88rem;">No links yet. Add one above!</span>';
    return;
  }

  links.forEach((link) => {
    const chip = document.createElement('span');
    chip.className = 'link-chip';

    const anchor = document.createElement('a');
    anchor.href   = link.url;
    anchor.target = '_blank';
    anchor.rel    = 'noopener noreferrer';
    anchor.textContent = link.name;
    anchor.style.cssText = 'text-decoration:none;color:inherit;';

    const del = document.createElement('button');
    del.className   = 'link-chip-delete';
    del.textContent = '✕';
    del.title       = 'Remove link';
    del.setAttribute('aria-label', `Remove ${link.name}`);
    del.addEventListener('click', () => {
      saveLinks(loadLinks().filter(l => l.id !== link.id));
      renderLinks();
    });

    chip.appendChild(anchor);
    chip.appendChild(del);
    linksContainer.appendChild(chip);
  });
}

function addLink() {
  const name = linkNameInput.value.trim();
  let   url  = linkUrlInput.value.trim();
  if (!name || !url) return;

  // Auto-prepend https:// if missing
  if (!/^https?:\/\//i.test(url)) url = 'https://' + url;

  const links = loadLinks();
  links.push({ id: crypto.randomUUID(), name, url });
  saveLinks(links);
  linkNameInput.value = '';
  linkUrlInput.value  = '';
  renderLinks();
}

btnAddLink.addEventListener('click', addLink);
linkUrlInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') addLink(); });

renderLinks();

/* ──────────────────────────────────────────
   UTILITY
   ────────────────────────────────────────── */

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
