async function api(path, options = {}) {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json' },
    ...options
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return res.json();
}

function formatTime(iso) {
  return new Date(iso).toLocaleString();
}

function escapeHtml(str) {
  return str
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function makeItemRow({ id, text, done, meta, onToggle, onDelete }) {
  const li = document.createElement('li');
  li.className = `item${done ? ' done' : ''}`;
  li.innerHTML = `
    <input type="checkbox" ${done ? 'checked' : ''}>
    <div class="text">${escapeHtml(text)}</div>
    <div class="meta">${escapeHtml(meta)}</div>
    <button class="danger" type="button">Delete</button>
  `;

  li.querySelector('input').addEventListener('change', async (e) => {
    await onToggle(id, e.target.checked);
  });

  li.querySelector('button').addEventListener('click', async () => {
    await onDelete(id);
  });

  return li;
}

function makeNoteRow({ id, author, message, createdAt, onDelete }) {
  const li = document.createElement('li');
  li.className = 'item';
  li.innerHTML = `
    <div class="text">
      <strong>${escapeHtml(author)}</strong>: ${escapeHtml(message)}
      <div class="meta">${escapeHtml(formatTime(createdAt))}</div>
    </div>
    <button class="danger" type="button">Delete</button>
  `;

  li.querySelector('button').addEventListener('click', async () => {
    await onDelete(id);
  });

  return li;
}

const groceryForm = document.getElementById('grocery-form');
const groceryInput = document.getElementById('grocery-input');
const groceryList = document.getElementById('grocery-list');

const choreForm = document.getElementById('chore-form');
const choreInput = document.getElementById('chore-input');
const choreAssignee = document.getElementById('chore-assignee');
const choreList = document.getElementById('chore-list');

const noteForm = document.getElementById('note-form');
const noteAuthor = document.getElementById('note-author');
const noteMessage = document.getElementById('note-message');
const noteList = document.getElementById('note-list');

async function render() {
  const state = await api('/api/state');

  groceryList.innerHTML = '';
  for (const g of state.groceries) {
    groceryList.appendChild(
      makeItemRow({
        id: g.id,
        text: g.text,
        done: g.done,
        meta: formatTime(g.createdAt),
        onToggle: async (id, done) => {
          await api(`/api/groceries/${id}`, {
            method: 'PATCH',
            body: JSON.stringify({ done })
          });
          await render();
        },
        onDelete: async (id) => {
          await api(`/api/groceries/${id}`, { method: 'DELETE' });
          await render();
        }
      })
    );
  }

  choreList.innerHTML = '';
  for (const c of state.chores) {
    choreList.appendChild(
      makeItemRow({
        id: c.id,
        text: `${c.text} (${c.assignee})`,
        done: c.done,
        meta: formatTime(c.createdAt),
        onToggle: async (id, done) => {
          await api(`/api/chores/${id}`, {
            method: 'PATCH',
            body: JSON.stringify({ done })
          });
          await render();
        },
        onDelete: async (id) => {
          await api(`/api/chores/${id}`, { method: 'DELETE' });
          await render();
        }
      })
    );
  }

  noteList.innerHTML = '';
  for (const n of state.notes) {
    noteList.appendChild(
      makeNoteRow({
        ...n,
        onDelete: async (id) => {
          await api(`/api/notes/${id}`, { method: 'DELETE' });
          await render();
        }
      })
    );
  }
}

groceryForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const text = groceryInput.value.trim();
  if (!text) return;
  await api('/api/groceries', {
    method: 'POST',
    body: JSON.stringify({ text })
  });
  groceryInput.value = '';
  await render();
});

choreForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const text = choreInput.value.trim();
  const assignee = choreAssignee.value.trim() || 'Anyone';
  if (!text) return;
  await api('/api/chores', {
    method: 'POST',
    body: JSON.stringify({ text, assignee })
  });
  choreInput.value = '';
  choreAssignee.value = '';
  await render();
});

noteForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const author = noteAuthor.value.trim() || 'Family';
  const message = noteMessage.value.trim();
  if (!message) return;
  await api('/api/notes', {
    method: 'POST',
    body: JSON.stringify({ author, message })
  });
  noteMessage.value = '';
  await render();
});

render().catch((err) => {
  alert(err.message);
});

setInterval(() => {
  render().catch(() => {});
}, 5000);
