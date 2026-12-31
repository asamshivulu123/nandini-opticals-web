import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distIndexPath = path.join(rootDir, 'dist', 'index.html');
const shellTargetPath = path.join(rootDir, 'server', 'dist-shell.html');

if (!fs.existsSync(distIndexPath)) {
  console.error('Missing dist/index.html. Run vite build first.');
  process.exit(1);
}

fs.copyFileSync(distIndexPath, shellTargetPath);
fs.unlinkSync(distIndexPath);
console.log('Prepared server/dist-shell.html and removed dist/index.html for SSR SEO routing.');
