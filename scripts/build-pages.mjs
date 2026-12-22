import { cpSync, existsSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const root = process.cwd();
const apiDir = path.join(root, 'src', 'app', 'api');
const parkedApi = path.join(root, '.pages-api');
const outDir = path.join(root, 'out');

function parkApi() {
  if (existsSync(parkedApi)) rmSync(parkedApi, { recursive: true, force: true });
  if (existsSync(apiDir)) renameSync(apiDir, parkedApi);
}

function restoreApi() {
  if (existsSync(apiDir)) rmSync(apiDir, { recursive: true, force: true });
  if (existsSync(parkedApi)) renameSync(parkedApi, apiDir);
}

parkApi();
try {
  const result = spawnSync(process.platform === 'win32' ? 'npx.cmd' : 'npx', ['next', 'build'], {
    cwd: root,
    stdio: 'inherit',
    env: {
      ...process.env,
      HARBOR_PAGES: '1',
      NEXT_PUBLIC_HARBOR_DEMO: '1',
      NEXT_PUBLIC_BASE_PATH: process.env.NEXT_PUBLIC_BASE_PATH || '',
    },
    shell: process.platform === 'win32',
  });
  if (result.status !== 0) process.exit(result.status ?? 1);
  if (!existsSync(outDir)) {
    console.error('GitHub Pages build did not produce an out directory.');
    process.exit(1);
  }
  writeFileSync(path.join(outDir, '.nojekyll'), '');
  const publicDir = path.join(root, 'public');
  if (existsSync(publicDir)) cpSync(publicDir, outDir, { recursive: true });
} finally {
  restoreApi();
}
