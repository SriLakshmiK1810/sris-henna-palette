import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const portfolioFile = path.join(root, 'src', 'data', 'portfolio.json');
const COOKIE = 'sris_admin';
const SESSION_SECONDS = 8 * 60 * 60;
const MAX_BODY = 1024 * 1024;
const storageBucket = () => process.env.SUPABASE_STORAGE_BUCKET || 'portfolio-images';

function getSupabaseConfig() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
  const missing = [];
  if (!url) missing.push('SUPABASE_URL or VITE_SUPABASE_URL');
  if (!key) missing.push('SUPABASE_SERVICE_ROLE_KEY or SUPABASE_SECRET_KEY');
  if (missing.length) throw Object.assign(new Error(`Server configuration is incomplete: set ${missing.join(', ')}.`), { statusCode: 503, code: 'SUPABASE_CONFIG_MISSING', missing });
  let parsedUrl;
  try { parsedUrl = new URL(url); } catch { throw Object.assign(new Error('SUPABASE_URL must be a valid HTTPS project URL.'), { statusCode: 503, code: 'SUPABASE_URL_INVALID' }); }
  if (parsedUrl.protocol !== 'https:') throw Object.assign(new Error('SUPABASE_URL must be an HTTPS project URL.'), { statusCode: 503, code: 'SUPABASE_URL_INVALID' });
  if (key.startsWith('sb_publishable_')) throw Object.assign(new Error('The server Supabase key must be a secret/service-role key, not a publishable key.'), { statusCode: 503, code: 'SUPABASE_KEY_INVALID' });
  return { url: url.replace(/\/$/, ''), key };
}

function getAdminConfig() {
  const supabase = getSupabaseConfig();
  const password = process.env.ADMIN_PASSWORD;
  const sessionSecret = process.env.ADMIN_SESSION_SECRET;
  const missing = [];
  if (!password || password.length < 12 || password === 'replace-with-a-long-unique-password') missing.push('ADMIN_PASSWORD (unique, 12 or more characters)');
  if (!sessionSecret || sessionSecret.length < 32 || sessionSecret.startsWith('replace-with-')) missing.push('ADMIN_SESSION_SECRET (random, 32 or more characters)');
  if (missing.length) throw Object.assign(new Error(`Server configuration is incomplete: set ${missing.join(', ')}.`), { statusCode: 503, code: 'ADMIN_CONFIG_MISSING', missing });
  return { ...supabase, password, sessionSecret };
}

function headers(config, extra = {}) {
  const authorization = config.key.startsWith('sb_secret_') ? {} : { authorization: `Bearer ${config.key}` };
  return { apikey: config.key, ...authorization, 'content-type': 'application/json', ...extra };
}

async function supabase(pathname, options = {}) {
  const config = getSupabaseConfig();
  let response;
  try {
    response = await fetch(`${config.url}${pathname}`, { ...options, headers: headers(config, options.headers) });
  } catch {
    throw Object.assign(new Error('Could not connect to Supabase. Check the project URL and server network access.'), { statusCode: 502, code: 'SUPABASE_UNREACHABLE' });
  }
  const text = response.status === 204 ? '' : await response.text();
  const body = text ? (() => { try { return JSON.parse(text); } catch { return null; } })() : null;
  if (!response.ok) {
    const error = new Error(body?.message || body?.error || `Supabase request failed (${response.status}).`);
    error.statusCode = response.status;
    error.code = 'SUPABASE_HTTP_ERROR';
    throw error;
  }
  return body;
}

function sign(value, secret) { return createHmac('sha256', secret).update(value).digest('base64url'); }

function cookieValue(req) {
  const cookie = req.headers.cookie || '';
  for (const part of cookie.split(';')) {
    const [name, ...rest] = part.trim().split('=');
    if (name === COOKIE) return decodeURIComponent(rest.join('='));
  }
  return '';
}

function authenticated(req) {
  let config;
  try { config = getAdminConfig(); } catch { return false; }
  const [payload, signature, extra] = cookieValue(req).split('.');
  if (!payload || !signature || extra) return false;
  const expected = sign(payload, config.sessionSecret);
  const suppliedBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  if (suppliedBuffer.length !== expectedBuffer.length || !timingSafeEqual(suppliedBuffer, expectedBuffer)) return false;
  const expires = Number(payload.split(':', 1)[0]);
  return Number.isSafeInteger(expires) && expires > Date.now();
}

function secureCookie(req) {
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
  return forwardedProto === 'https' || process.env.NODE_ENV === 'production' ? '; Secure' : '';
}

function setCookie(res, value, req, maxAge = SESSION_SECONDS) {
  res.setHeader('set-cookie', `${COOKIE}=${encodeURIComponent(value)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}${secureCookie(req)}`);
}

function checkOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) throw Object.assign(new Error('This request must come from the admin website.'), { statusCode: 403 });
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  let originHost;
  try { originHost = new URL(origin).host; } catch { originHost = ''; }
  if (!host || originHost.toLowerCase() !== String(host).split(',')[0].trim().toLowerCase()) {
    throw Object.assign(new Error('Cross-site admin requests are not allowed.'), { statusCode: 403 });
  }
}

async function bodyOf(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (Buffer.isBuffer(req.body)) return JSON.parse(req.body.toString('utf8') || '{}');
  if (typeof req.body === 'string') { try { return JSON.parse(req.body || '{}'); } catch { throw Object.assign(new Error('Invalid JSON request.'), { statusCode: 400 }); } }
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0;
    req.on('data', chunk => {
      size += chunk.length;
      if (size > MAX_BODY) { reject(Object.assign(new Error('Request is too large.'), { statusCode: 413 })); req.destroy(); }
      else chunks.push(chunk);
    });
    req.on('end', () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')); } catch { reject(Object.assign(new Error('Invalid JSON request.'), { statusCode: 400 })); } });
    req.on('error', reject);
  });
}

function send(res, status, value) {
  const payload = JSON.stringify(value);
  res.statusCode = status;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.setHeader('cache-control', 'no-store');
  res.setHeader('x-content-type-options', 'nosniff');
  res.setHeader('content-security-policy', "default-src 'none'; frame-ancestors 'none'; base-uri 'none'");
  res.end(payload);
}

function validId(value) { return /^\d+$/.test(String(value)); }

function validatePortfolio(data) {
  if (!data || !Array.isArray(data.items) || !Array.isArray(data.categories) || !data.routeAliases || typeof data.routeAliases !== 'object' || Array.isArray(data.routeAliases)) {
    throw Object.assign(new Error('Portfolio data shape is invalid.'), { statusCode: 400 });
  }
  const ids = new Set();
  for (const item of data.items) {
    if (!item || typeof item.id !== 'string' || !item.id.trim() || ids.has(item.id)) throw Object.assign(new Error('Every design needs a unique ID.'), { statusCode: 400 });
    ids.add(item.id);
    for (const image of [item.image, ...(Array.isArray(item.galleryImages) ? item.galleryImages : [])].filter(Boolean)) {
      if (typeof image !== 'string' || !(image.startsWith('/images/') || isOwnedStorageUrl(image))) throw Object.assign(new Error(`Image URL is not supported for design “${item.title || item.id}”.`), { statusCode: 400 });
    }
  }
}

function isOwnedStorageUrl(value) {
  try {
    const config = getSupabaseConfig();
    const url = new URL(value);
    return url.origin === new URL(config.url).origin && url.pathname.startsWith(`/storage/v1/object/public/${storageBucket()}/`);
  } catch { return false; }
}

function storagePathFromUrl(value) {
  if (typeof value !== 'string' || value.startsWith('/images/')) return null;
  if (!isOwnedStorageUrl(value)) throw Object.assign(new Error('Image is not in this project’s portfolio storage bucket.'), { statusCode: 400 });
  const pathname = new URL(value).pathname;
  return pathname.slice(`/storage/v1/object/public/${storageBucket()}/`.length).split('/').map(decodeURIComponent).join('/');
}

function encodePath(value) { return value.split('/').map(encodeURIComponent).join('/'); }

async function portfolioData() {
  try {
    const rows = await supabase(`/rest/v1/portfolio_state?id=eq.current&select=data&limit=1`);
    if (rows?.[0]?.data) return rows[0].data;
  } catch (error) {
    if (error.statusCode !== 404) throw error;
  }
  return JSON.parse(await readFile(portfolioFile, 'utf8'));
}

async function savePortfolio(data) {
  validatePortfolio(data);
  await supabase('/rest/v1/portfolio_state?on_conflict=id', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ id: 'current', data, updated_at: new Date().toISOString() }),
  });
  const designs = data.items.filter(item => item?.id && item?.title).map(item => ({ id: item.id, title: item.title }));
  if (designs.length) await supabase('/rest/v1/design_catalog?on_conflict=id', {
    method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(designs),
  });
}

function imageType(name, mime) {
  const extension = String(name).toLowerCase().split('.').pop();
  const allowed = { jpg: ['image/jpeg', 'image/jpg'], jpeg: ['image/jpeg', 'image/jpg'], png: ['image/png'], webp: ['image/webp'] };
  if (!allowed[extension] || !allowed[extension].includes(String(mime).toLowerCase())) throw Object.assign(new Error('Choose a JPEG, PNG, or WebP image.'), { statusCode: 400 });
  return extension === 'jpeg' ? 'jpg' : extension;
}

function safeSegment(value) {
  const normalized = String(value || '').normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48);
  return normalized || 'designs';
}

async function signUploads(body) {
  if (!Array.isArray(body.files) || !body.files.length || body.files.length > 30) throw Object.assign(new Error('Upload between 1 and 30 images at a time.'), { statusCode: 400 });
  const folder = String(body.folder || 'designs').split('/').map(safeSegment).join('/');
  const config = getSupabaseConfig();
  const uploads = [];
  for (const file of body.files) {
    const ext = imageType(file.name, file.type);
    const cleanName = safeSegment(String(file.name).replace(/\.[^.]+$/, '')).slice(0, 48);
    const objectPath = `${folder}/${Date.now()}-${randomBytes(8).toString('hex')}-${cleanName}.${ext}`;
    const response = await fetch(`${config.url}/storage/v1/object/upload/sign/${encodeURIComponent(storageBucket())}/${encodePath(objectPath)}`, {
      method: 'POST', headers: headers(config, { 'x-upsert': 'true' }),
    });
    const result = await response.json().catch(() => null);
    if (!response.ok) throw Object.assign(new Error(result?.message || result?.error || `Could not prepare photo upload (${response.status}).`), { statusCode: response.status });
    const signedPath = result?.signedURL || result?.signedUrl || result?.url;
    if (!signedPath || !result?.token) throw Object.assign(new Error('Supabase did not return a signed upload URL.'), { statusCode: 502 });
    const uploadUrl = new URL(signedPath, `${config.url}/storage/v1/`);
    if (uploadUrl.pathname.startsWith('/object/')) uploadUrl.pathname = `/storage/v1${uploadUrl.pathname}`;
    if (uploadUrl.origin !== new URL(config.url).origin) throw Object.assign(new Error('Supabase returned an invalid upload URL.'), { statusCode: 502 });
    const publicUrl = `${config.url}/storage/v1/object/public/${encodeURIComponent(storageBucket())}/${encodePath(objectPath)}`;
    uploads.push({ uploadUrl: uploadUrl.toString(), publicUrl, contentType: file.type, maxBytes: 12 * 1024 * 1024 });
  }
  return uploads;
}

async function route(req, res) {
  const pathname = new URL(req.url, 'http://localhost').pathname;
  if (!pathname.startsWith('/api/')) return send(res, 404, { error: 'Not found.' });
  const method = req.method || 'GET';
  if (pathname === '/api/login' && method === 'POST') {
    checkOrigin(req);
    const config = getAdminConfig();
    const input = await bodyOf(req);
    const candidate = Buffer.from(String(input.password || ''));
    const expected = Buffer.from(config.password);
    const passwordMatch = candidate.length === expected.length && timingSafeEqual(candidate, expected);
    candidate.fill(0); expected.fill(0);
    if (!passwordMatch) return send(res, 401, { error: 'Password did not match.' });
    const payload = `${Date.now() + SESSION_SECONDS * 1000}:${randomBytes(24).toString('base64url')}`;
    setCookie(res, `${payload}.${sign(payload, config.sessionSecret)}`, req);
    return send(res, 200, { ok: true });
  }
  if (pathname === '/api/logout' && method === 'POST') {
    checkOrigin(req);
    setCookie(res, '', req, 0);
    return send(res, 200, { ok: true });
  }
  if (pathname === '/api/portfolio' && method === 'GET') return send(res, 200, await portfolioData());
  if (!pathname.startsWith('/api/')) return send(res, 404, { error: 'Not found.' });
  if (!authenticated(req)) return send(res, 401, { error: 'Sign in to continue.' });
  if (method !== 'GET') checkOrigin(req);

  if (pathname === '/api/data' && method === 'GET') return send(res, 200, await portfolioData());
  if (pathname === '/api/data' && method === 'PUT') {
    const data = await bodyOf(req);
    await savePortfolio(data);
    return send(res, 200, { ok: true });
  }
  if (pathname === '/api/reviews' && method === 'GET') {
    const status = new URL(req.url, 'http://localhost').searchParams.get('status');
    if (status && !['pending', 'approved', 'rejected'].includes(status)) return send(res, 400, { error: 'Review status is invalid.' });
    return send(res, 200, await supabase(`/rest/v1/design_reviews?select=id,design_id,customer_name,rating,comment,status,created_at,design_catalog(title)&order=created_at.desc${status ? `&status=eq.${status}` : ''}`));
  }
  if (pathname === '/api/reviews' && method === 'PATCH') {
    const input = await bodyOf(req);
    if (!validId(input.id) || !['approved', 'rejected'].includes(input.status)) return send(res, 400, { error: 'Review action is invalid.' });
    const rows = await supabase(`/rest/v1/design_reviews?id=eq.${input.id}`, { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ status: input.status, moderated_at: new Date().toISOString() }) });
    if (!rows?.length) return send(res, 404, { error: 'Review not found.' });
    return send(res, 200, rows[0]);
  }
  if (pathname === '/api/reviews' && method === 'DELETE') {
    const input = await bodyOf(req);
    if (!validId(input.id)) return send(res, 400, { error: 'Review ID is invalid.' });
    const rows = await supabase(`/rest/v1/design_reviews?id=eq.${input.id}&select=id`, { method: 'DELETE', headers: { Prefer: 'return=representation' } });
    if (!rows?.length) return send(res, 404, { error: 'Review not found. It may already have been deleted.' });
    return send(res, 200, { ok: true, id: rows[0].id });
  }
  if (pathname === '/api/feedback' && method === 'GET') return send(res, 200, await supabase('/rest/v1/customer_feedback?select=id,customer_name,feedback_type,comment,created_at&order=created_at.desc'));
  if (pathname === '/api/feedback' && method === 'DELETE') {
    const input = await bodyOf(req);
    if (!validId(input.id)) return send(res, 400, { error: 'Feedback ID is invalid.' });
    const rows = await supabase(`/rest/v1/customer_feedback?id=eq.${input.id}&select=id`, { method: 'DELETE', headers: { Prefer: 'return=representation' } });
    if (!rows?.length) return send(res, 404, { error: 'Feedback not found. It may already have been deleted.' });
    return send(res, 200, { ok: true, id: rows[0].id });
  }
  if (pathname === '/api/images' && method === 'POST') {
    const input = await bodyOf(req);
    if (input.files?.some(file => typeof file.data === 'string')) return send(res, 413, { error: 'Image bytes cannot pass through a Vercel function. Send file name and type to receive a direct Storage upload URL.' });
    const uploads = await signUploads(input);
    return send(res, 200, { uploads, images: uploads.map(upload => upload.publicUrl) });
  }
  if (pathname === '/api/images' && method === 'DELETE') {
    const input = await bodyOf(req);
    if (typeof input.image !== 'string') return send(res, 400, { error: 'Image URL is invalid.' });
    const objectPath = storagePathFromUrl(input.image);
    if (!objectPath) return send(res, 200, { ok: true, preserved: true });
    const config = getSupabaseConfig();
    const response = await fetch(`${config.url}/storage/v1/object/${encodeURIComponent(storageBucket())}`, {
      method: 'DELETE', headers: headers(config), body: JSON.stringify({ prefixes: [objectPath] }),
    });
    if (!response.ok && response.status !== 404) {
      const body = await response.json().catch(() => null);
      throw Object.assign(new Error(body?.message || body?.error || `Could not remove stored image (${response.status}).`), { statusCode: response.status, code: 'SUPABASE_HTTP_ERROR' });
    }
    return send(res, 200, { ok: true });
  }
  return send(res, 404, { error: 'Not found.' });
}

export default async function handler(req, res) {
  try { await route(req, res); }
  catch (error) {
    const status = error.statusCode || 400;
    const code = error.code || 'API_REQUEST_FAILED';
    const pathname = (() => { try { return new URL(req.url, 'http://localhost').pathname; } catch { return '/invalid-url'; } })();
    console.error('[api] request failed', JSON.stringify({ path: pathname, method: req.method || 'GET', status, code, missing: error.missing || undefined, upstreamStatus: code === 'SUPABASE_HTTP_ERROR' ? status : undefined }));
    if (!res.headersSent) send(res, status, { error: error.message || 'Request failed.' });
    else res.destroy();
  }
}
