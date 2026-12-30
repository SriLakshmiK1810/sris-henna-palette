import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bucket = process.env.SUPABASE_STORAGE_BUCKET || 'portfolio-images';

function loadEnv(source) {
  for (const line of source.split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!match || process.env[match[1]] !== undefined) continue;
    const value = match[2].replace(/^(['"])(.*)\1$/, '$2');
    process.env[match[1]] = value;
  }
}

try { loadEnv(await readFile(path.join(root, '.env'), 'utf8')); } catch {}

const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
if (!url || !key || key.startsWith('sb_publishable_')) throw new Error('Set SUPABASE_URL and a server-only SUPABASE_SERVICE_ROLE_KEY in .env before migrating.');
const base = url.replace(/\/$/, '');
const auth = key.startsWith('sb_secret_') ? {} : { authorization: `Bearer ${key}` };
const headers = { apikey: key, ...auth };

async function request(endpoint, options = {}) {
  const response = await fetch(`${base}${endpoint}`, { ...options, headers: { ...headers, ...options.headers } });
  const text = response.status === 204 ? '' : await response.text();
  const body = text ? (() => { try { return JSON.parse(text); } catch { return null; } })() : null;
  return { response, body };
}

const stateCheck = await request('/rest/v1/portfolio_state?id=eq.current&select=id&limit=1');
if (!stateCheck.response.ok) throw new Error(`Could not inspect portfolio_state (HTTP ${stateCheck.response.status}). Apply the additive portfolio migration first.`);
if (stateCheck.body?.length) throw new Error('A portfolio_state row already exists. Migration stopped without replacing it or uploading files. Review the remote row before choosing a separate import plan.');

const data = JSON.parse(await readFile(path.join(root, 'src', 'data', 'portfolio.json'), 'utf8'));
const bucketCheck = await request(`/storage/v1/bucket/${encodeURIComponent(bucket)}`);
if (bucketCheck.response.status === 404) {
  const created = await request('/storage/v1/bucket', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ id: bucket, name: bucket, public: true, file_size_limit: 12582912, allowed_mime_types: ['image/jpeg', 'image/png', 'image/webp'] }),
  });
  if (!created.response.ok && created.response.status !== 409) throw new Error(`Could not create the ${bucket} bucket (HTTP ${created.response.status}).`);
} else if (!bucketCheck.response.ok) throw new Error(`Could not inspect the ${bucket} bucket (HTTP ${bucketCheck.response.status}).`);
else if (bucketCheck.body?.public !== true) throw new Error(`The existing ${bucket} bucket is not public. Migration stopped without changing it.`);

const refs = new Set(data.items.flatMap(item => [item.image, ...(item.galleryImages || [])]).filter(image => typeof image === 'string' && image.startsWith('/images/')));
const publicImage = new Map();
const encodePath = value => value.split('/').map(encodeURIComponent).join('/');
for (const image of refs) {
  const relative = image.slice('/images/'.length);
  const filePath = path.join(root, 'public', 'images', ...relative.split('/'));
  const contents = await readFile(filePath);
  const extension = path.extname(filePath).toLowerCase();
  const contentType = extension === '.jpg' || extension === '.jpeg' ? 'image/jpeg' : extension === '.png' ? 'image/png' : extension === '.webp' ? 'image/webp' : '';
  if (!contentType) throw new Error(`Unsupported image type in ${image}. Migration stopped.`);
  const uploaded = await request(`/storage/v1/object/${encodeURIComponent(bucket)}/${encodePath(relative)}`, {
    method: 'POST', headers: { 'content-type': contentType, 'x-upsert': 'true' }, body: contents,
  });
  if (!uploaded.response.ok) throw new Error(`Could not upload ${image} (HTTP ${uploaded.response.status}). Local source file is unchanged.`);
  publicImage.set(image, `${base}/storage/v1/object/public/${encodeURIComponent(bucket)}/${encodePath(relative)}`);
}

for (const item of data.items) {
  if (publicImage.has(item.image)) item.image = publicImage.get(item.image);
  if (Array.isArray(item.galleryImages)) item.galleryImages = item.galleryImages.map(image => publicImage.get(image) || image);
}

const catalog = data.items.filter(item => item.id && item.title).map(item => ({ id: item.id, title: item.title }));
const catalogResult = await request('/rest/v1/design_catalog?on_conflict=id', {
  method: 'POST', headers: { 'content-type': 'application/json', Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify(catalog),
});
if (!catalogResult.response.ok) throw new Error(`Images were uploaded but design_catalog sync failed (HTTP ${catalogResult.response.status}). Local files are unchanged; rerun after resolving this error.`);

const inserted = await request('/rest/v1/portfolio_state?on_conflict=id', {
  method: 'POST', headers: { 'content-type': 'application/json', Prefer: 'resolution=ignore-duplicates,return=representation' },
  body: JSON.stringify({ id: 'current', data, updated_at: new Date().toISOString() }),
});
if (!inserted.response.ok) throw new Error(`Images were uploaded but portfolio data insert failed (HTTP ${inserted.response.status}). Local files are unchanged; rerun after resolving this error.`);
if (!inserted.body?.length) throw new Error('A portfolio row was created by another process. No existing row was overwritten; inspect it manually.');
console.log(`Migrated ${data.items.length} designs, ${Object.keys(data.routeAliases).length} route aliases and ${refs.size} images. Local JSON and image files were preserved.`);
