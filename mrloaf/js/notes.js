const DECOY_STORAGE_KEY = 'daily_notes_student_v1';
const DEFAULT_NOTES = [
  { id: 'n1', text: 'Print & xerox Unit 3 notes before 2nd hour', tag: 'Classes', done: false },
  { id: 'n2', text: 'Finish remaining 4 slides for group PPT', tag: 'Assignments', done: false },
  { id: 'n3', text: 'Check internals syllabus from class group', tag: 'Classes', done: true },
  { id: 'n4', text: 'Return library book before Friday fine starts', tag: 'To-Do', done: false },
  { id: 'n5', text: 'Clear phone storage + backup gallery screenshots', tag: 'Random', done: false },
  { id: 'n6', text: 'Buy black gel pens and yellow sticky notes', tag: 'To-Do', done: true },
];

function escapeHtml(str = '') {
  return String(str).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}

let notes = [];
try {
  const saved = localStorage.getItem(DECOY_STORAGE_KEY);
  notes = saved ? JSON.parse(saved) : [...DEFAULT_NOTES];
} catch (_) {
  notes = [...DEFAULT_NOTES];
}

const listEl = document.getElementById('decoy-notes-list');
const formEl = document.getElementById('decoy-note-form');
const inputEl = document.getElementById('decoy-note-input');
const tagEl = document.getElementById('decoy-note-tag');
const lockBtn = document.getElementById('decoy-lock-btn');

function saveNotes() {
  try { localStorage.setItem(DECOY_STORAGE_KEY, JSON.stringify(notes)); } catch (_) {}
}

function renderNotes() {
  listEl.innerHTML = '';
  notes.forEach(note => {
    const row = document.createElement('div');
    row.className = 'bg-white rounded-2xl border border-gray-200 px-4 py-3 flex items-center justify-between gap-3 shadow-sm';
    row.innerHTML = `
      <label class="flex items-center gap-3 flex-1 cursor-pointer">
        <input type="checkbox" ${note.done ? 'checked' : ''} class="w-4 h-4 accent-gray-800 rounded" />
        <div class="min-w-0">
          <p class="text-sm ${note.done ? 'line-through text-gray-400' : 'text-gray-800'} break-words">${escapeHtml(note.text)}</p>
          <span class="inline-block mt-0.5 text-[10px] font-semibold px-2 py-0.5 rounded-md bg-gray-100 text-gray-600">${escapeHtml(note.tag)}</span>
        </div>
      </label>
      <button type="button" class="decoy-del-btn text-gray-400 hover:text-red-500 p-1">
        <span class="material-symbols-rounded text-[18px]">delete</span>
      </button>
    `;
    row.querySelector('input').addEventListener('change', (e) => {
      note.done = e.target.checked;
      saveNotes();
      renderNotes();
    });
    row.querySelector('.decoy-del-btn').addEventListener('click', () => {
      notes = notes.filter(n => n.id !== note.id);
      saveNotes();
      renderNotes();
    });
    listEl.appendChild(row);
  });
}

formEl.addEventListener('submit', (e) => {
  e.preventDefault();
  const text = inputEl.value.trim();
  if (!text) return;
  notes.unshift({ id: `n-${Date.now()}`, text, tag: tagEl.value, done: false });
  inputEl.value = '';
  saveNotes();
  renderNotes();
});

lockBtn.addEventListener('click', async () => {
  try { await fetch('/api/logout', { method: 'POST', credentials: 'same-origin' }); } catch (_) {}
  window.location.href = 'index.html';
});

renderNotes();
