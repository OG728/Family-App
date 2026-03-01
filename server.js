const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');

const HOST = '0.0.0.0';
const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');
const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'store.json');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

if (!fs.existsSync(DATA_FILE)) {
  fs.writeFileSync(
    DATA_FILE,
    JSON.stringify(
      {
        groceries: [],
        chores: [],
        notes: []
      },
      null,
      2
    )
  );
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

function parseRequestBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1e6) {
        req.destroy();
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      if (!raw) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch (err) {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function readStore() {
  const raw = fs.readFileSync(DATA_FILE, 'utf8').replace(/^\uFEFF/, '');
  return JSON.parse(raw);
}

function writeStore(store) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(store, null, 2));
}

function id() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function isSafePath(targetPath) {
  const normalized = path.normalize(targetPath);
  return !normalized.includes('..');
}

function getContentType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  switch (ext) {
    case '.html':
      return 'text/html; charset=utf-8';
    case '.css':
      return 'text/css; charset=utf-8';
    case '.js':
      return 'application/javascript; charset=utf-8';
    case '.json':
      return 'application/json; charset=utf-8';
    default:
      return 'text/plain; charset=utf-8';
  }
}

function serveStatic(req, res, pathname) {
  const requested = pathname === '/' ? '/index.html' : pathname;
  if (!isSafePath(requested)) {
    sendJson(res, 400, { error: 'Invalid path' });
    return;
  }

  const filePath = path.join(PUBLIC_DIR, requested);
  if (!filePath.startsWith(PUBLIC_DIR)) {
    sendJson(res, 400, { error: 'Invalid path' });
    return;
  }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }

    res.writeHead(200, { 'Content-Type': getContentType(filePath) });
    res.end(data);
  });
}

async function handleApi(req, res, pathname) {
  try {
    if (req.method === 'GET' && pathname === '/api/state') {
      const store = readStore();
      sendJson(res, 200, store);
      return;
    }

    if (req.method === 'POST' && pathname === '/api/groceries') {
      const body = await parseRequestBody(req);
      const text = String(body.text || '').trim();
      if (!text) {
        sendJson(res, 400, { error: 'Grocery text is required' });
        return;
      }
      const store = readStore();
      const item = { id: id(), text, done: false, createdAt: new Date().toISOString() };
      store.groceries.unshift(item);
      writeStore(store);
      sendJson(res, 201, item);
      return;
    }

    if (req.method === 'PATCH' && pathname.startsWith('/api/groceries/')) {
      const groceryId = pathname.split('/').pop();
      const body = await parseRequestBody(req);
      const store = readStore();
      const item = store.groceries.find((g) => g.id === groceryId);
      if (!item) {
        sendJson(res, 404, { error: 'Item not found' });
        return;
      }
      if (typeof body.done === 'boolean') {
        item.done = body.done;
      }
      writeStore(store);
      sendJson(res, 200, item);
      return;
    }

    if (req.method === 'DELETE' && pathname.startsWith('/api/groceries/')) {
      const groceryId = pathname.split('/').pop();
      const store = readStore();
      const before = store.groceries.length;
      store.groceries = store.groceries.filter((g) => g.id !== groceryId);
      if (store.groceries.length === before) {
        sendJson(res, 404, { error: 'Item not found' });
        return;
      }
      writeStore(store);
      sendJson(res, 200, { ok: true });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/chores') {
      const body = await parseRequestBody(req);
      const text = String(body.text || '').trim();
      const assignee = String(body.assignee || 'Anyone').trim() || 'Anyone';
      if (!text) {
        sendJson(res, 400, { error: 'Chore text is required' });
        return;
      }
      const store = readStore();
      const item = {
        id: id(),
        text,
        assignee,
        done: false,
        createdAt: new Date().toISOString()
      };
      store.chores.unshift(item);
      writeStore(store);
      sendJson(res, 201, item);
      return;
    }

    if (req.method === 'PATCH' && pathname.startsWith('/api/chores/')) {
      const choreId = pathname.split('/').pop();
      const body = await parseRequestBody(req);
      const store = readStore();
      const item = store.chores.find((c) => c.id === choreId);
      if (!item) {
        sendJson(res, 404, { error: 'Chore not found' });
        return;
      }
      if (typeof body.done === 'boolean') {
        item.done = body.done;
      }
      if (typeof body.assignee === 'string' && body.assignee.trim()) {
        item.assignee = body.assignee.trim();
      }
      writeStore(store);
      sendJson(res, 200, item);
      return;
    }

    if (req.method === 'DELETE' && pathname.startsWith('/api/chores/')) {
      const choreId = pathname.split('/').pop();
      const store = readStore();
      const before = store.chores.length;
      store.chores = store.chores.filter((c) => c.id !== choreId);
      if (store.chores.length === before) {
        sendJson(res, 404, { error: 'Chore not found' });
        return;
      }
      writeStore(store);
      sendJson(res, 200, { ok: true });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/notes') {
      const body = await parseRequestBody(req);
      const author = String(body.author || 'Family').trim() || 'Family';
      const message = String(body.message || '').trim();
      if (!message) {
        sendJson(res, 400, { error: 'Message is required' });
        return;
      }
      const store = readStore();
      const note = { id: id(), author, message, createdAt: new Date().toISOString() };
      store.notes.unshift(note);
      store.notes = store.notes.slice(0, 100);
      writeStore(store);
      sendJson(res, 201, note);
      return;
    }

    if (req.method === 'DELETE' && pathname.startsWith('/api/notes/')) {
      const noteId = pathname.split('/').pop();
      const store = readStore();
      const before = store.notes.length;
      store.notes = store.notes.filter((n) => n.id !== noteId);
      if (store.notes.length === before) {
        sendJson(res, 404, { error: 'Note not found' });
        return;
      }
      writeStore(store);
      sendJson(res, 200, { ok: true });
      return;
    }

    sendJson(res, 404, { error: 'API endpoint not found' });
  } catch (err) {
    const code = err.message === 'Invalid JSON body' ? 400 : 500;
    sendJson(res, code, { error: err.message || 'Server error' });
  }
}

const server = http.createServer((req, res) => {
  const fullUrl = new URL(req.url, `http://${req.headers.host}`);
  const pathname = fullUrl.pathname;

  if (pathname.startsWith('/api/')) {
    handleApi(req, res, pathname);
    return;
  }

  serveStatic(req, res, pathname);
});

server.listen(PORT, HOST, () => {
  console.log(`Family LAN app running on http://localhost:${PORT}`);
  console.log('To share on WiFi, open from other devices at your computer LAN IP, e.g. http://192.168.1.5:3000');
});

