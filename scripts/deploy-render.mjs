import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const hookFile = path.join(root, '.render-deploy-hook');
let hook;
try {
  hook = (await fs.readFile(hookFile, 'utf8')).trim();
} catch {
  console.error('Add the Render deploy-hook URL to the local, git-ignored .render-deploy-hook file first.');
  process.exitCode = 1;
}

if (hook) {
  let target;
  try { target = new URL(hook); } catch { throw new Error('The configured Render deploy-hook URL is invalid.'); }
  if (target.protocol !== 'https:' || target.hostname !== 'api.render.com' || !target.pathname.startsWith('/deploy/')) {
    throw new Error('The hook must be an HTTPS Render deploy hook URL.');
  }
  const response = await fetch(target, { method: 'POST' });
  if (!response.ok) throw new Error(`Render rejected the deploy request (HTTP ${response.status}).`);
  console.log('Render accepted the deployment request. Check the service Deploys page for build status.');
}
