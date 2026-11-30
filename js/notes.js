import { logout } from './auth.js';

const DECOY_STORAGE_KEY = 'daily_notes_student_v1';
const DEFAULT_NOTES = [
  { id: 'dn_1', title: 'Print Unit 3 notes', body: 'Pages 14-38 before Friday lab.', tag: 'Classes', date: 'Today', done: false },
  { id: 'dn_2', title: 'Group PPT slides', body: 'Finish conclusion slide and references.', tag: 'Assignments', date: 'Today', done: false },
  { id: 'dn_3', title: 'Internals syllabus check', body: 'Confirm if Chapter 4 diagrams are included.', tag: 'Classes', date: 'Yesterday', done: false },
  { id: 'dn_4', title: 'Return library book', body: 'Due this week. Keep ID card in bag.', tag: 'To-Do', date: 'Yesterday', done: true },
];

function escapeHtml(str = '') {
  return String(str).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}

function loadNotes() {
  try {
    const raw = localStorage.getItem(DECOY_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (_) {}
  return [...DEFAULT_NOTES];
}

function saveNotes(list) {
  try { localStorage.setItem(DECOY_STORAGE_KEY, JSON.stringify(list)); } catch (_) {}
}

const dateEl = document.getElementById('decoy-date-label');
const gridEl = document.getElementById('decoy-notes-grid');
const formEl = document.getElementById('decoy-note-form');
const titleEl = document.getElementById('decoy-note-title');
const bodyEl = document.getElementById('decoy-note-body');
const tagEl = document.getElementById('decoy-note-tag');
const lockBtn = document.getElementById('decoy-lock-btn');

if (dateEl) {
  dateEl.textContent = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function renderNotes() {
  const notes = loadNotes();
  gridEl.innerHTML = '';
  if (!notes.length) {
    gridEl.innerHTML = '<p class="col-span-full text-center text-xs text-stone-400 py-8">No notes yet.</p>';
    return;
  }
  notes.forEach(note => {
    const textTitle = note.title || note.text || 'Note';
    const textBody = note.body || '';
    const card = document.createElement('div');
    card.className = `bg-white border border-stone-200 rounded-2xl p-3.5 shadow-sm flex flex-col justify-between gap-2.5 ${note.done ? 'opacity-65' : ''}`;
    card.innerHTML = `
      <div>
        <div class="flex items-center justify-between gap-2 mb-1.5">
          <span class="px-2 py-0.5 rounded-md bg-stone-100 text-stone-600 text-[10px] font-semibold uppercase">${escapeHtml(note.tag || 'General')}</span>
          <span class="text-[10px] text-stone-400">${escapeHtml(note.date || '')}</span>
        </div>
        <h3 class="text-sm font-bold text-stone-800 mb-1 ${note.done ? 'line-through' : ''}">${escapeHtml(textTitle)}</h3>
        ${textBody ? `<p class="text-xs text-stone-600 whitespace-pre-wrap leading-5">${escapeHtml(textBody)}</p>` : ''}
      </div>
      <div class="pt-2 border-t border-stone-100 flex items-center justify-between">
        <button type="button" data-action="toggle" class="text-[11px] font-medium text-stone-500 hover:text-stone-800 flex items-center gap-1">
          <span class="material-symbols-rounded text-[15px]">${note.done ? 'check_box' : 'check_box_outline_blank'}</span>
          <span>${note.done ? 'Done' : 'Mark done'}</span>
        </button>
        <button type="button" data-action="delete" class="text-stone-400 hover:text-red-600">
          <span class="material-symbols-rounded text-[15px]">delete</span>
        </button>
      </div>
    `;
    card.querySelector('[data-action="toggle"]').addEventListener('click', () => {
      saveNotes(loadNotes().map(n => n.id === note.id ? { ...n, done: !n.done } : n));
      renderNotes();
    });
    card.querySelector('[data-action="delete"]').addEventListener('click', () => {
      saveNotes(loadNotes().filter(n => n.id !== note.id));
      renderNotes();
    });
    gridEl.appendChild(card);
  });
}

formEl.addEventListener('submit', (e) => {
  e.preventDefault();
  const title = titleEl.value.trim();
  const body = bodyEl.value.trim();
  if (!title || !body) return;
  const list = loadNotes();
  list.unshift({ id: `dn_${Date.now()}`, title, body, tag: tagEl.value, date: 'Today', done: false });
  saveNotes(list);
  titleEl.value = '';
  bodyEl.value = '';
  renderNotes();
});

lockBtn.addEventListener('click', () => logout());

renderNotes();
