import { cp, mkdir } from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const target = path.join(root, 'dist', 'admin');
await mkdir(target, { recursive: true });
for (const file of ['index.html', 'admin.js', 'admin.css']) {
  await cp(path.join(root, 'admin', file), path.join(target, file));
}
console.log('Copied the existing admin interface into dist/admin.');
