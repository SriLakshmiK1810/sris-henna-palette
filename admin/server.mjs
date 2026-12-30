import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import apiHandler from '../api/_lib/admin.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const adminRoot = path.join(root, 'admin');
const imageRoot = path.join(root, 'public', 'images');
const envFile = path.join(root, '.env');

try {
  const text = await readFile(envFile, 'utf8');
  for (const line of text.split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!match || process.env[match[1]] !== undefined) continue;
    process.env[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2');
  }
} catch {}

function staticResponse(res, status, contents, type, head = false) {
  res.writeHead(status, {
    'content-type': type,
    'cache-control': 'no-cache',
    'x-content-type-options': 'nosniff',
    'content-security-policy': "default-src 'self'; img-src 'self' blob: data:; style-src 'self' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; script-src 'self'; connect-src 'self' https://*.supabase.co; base-uri 'none'; frame-ancestors 'none'",
  });
  res.end(head ? undefined : contents);
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');
  if (url.pathname.startsWith('/api/')) return apiHandler(req, res);
  if (req.method !== 'GET' && req.method !== 'HEAD') return staticResponse(res, 405, 'Method not allowed.', 'text/plain; charset=utf-8');
  if (url.pathname === '/' && process.env.NODE_ENV !== 'production') {
    res.writeHead(302, { location: 'http://localhost:5173/' });
    return res.end();
  }
  const decoded = decodeURIComponent(url.pathname);
  let file;
  if (decoded === '/admin' || decoded === '/admin/') file = path.join(adminRoot, 'index.html');
  else if (decoded === '/admin/admin.js' || decoded === '/admin/admin.css') file = path.join(adminRoot, path.basename(decoded));
  else if (decoded.startsWith('/images/')) {
    file = path.resolve(imageRoot, decoded.slice('/images/'.length));
    if (!file.toLowerCase().startsWith(`${imageRoot}${path.sep}`.toLowerCase())) return staticResponse(res, 404, 'Not found.', 'text/plain; charset=utf-8');
  } else return staticResponse(res, 404, 'Not found.', 'text/plain; charset=utf-8');
  const details = await stat(file).catch(() => null);
  if (!details?.isFile()) return staticResponse(res, 404, 'Not found.', 'text/plain; charset=utf-8');
  const ext = path.extname(file).toLowerCase();
  const type = ext === '.html' ? 'text/html; charset=utf-8' : ext === '.js' ? 'text/javascript; charset=utf-8' : ext === '.css' ? 'text/css; charset=utf-8' : ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
  staticResponse(res, 200, await readFile(file), type, req.method === 'HEAD');
});

const port = Number(process.env.ADMIN_PORT || 4174);
server.listen(port, '127.0.0.1', () => console.log(`Sri’s admin is running at http://127.0.0.1:${port}/admin`));
