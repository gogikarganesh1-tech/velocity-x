import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const platform = process.argv[2];
if (!['android', 'ios'].includes(platform)) {
  console.error('Choose android or ios. Pass --open to launch the native IDE.');
  process.exit(1);
}
if (platform === 'ios' && process.platform !== 'darwin') {
  console.error('Native iOS builds require macOS and Xcode. On iPhone or iPad, you can install the web app from Safari.');
  process.exit(1);
}

const project = fileURLToPath(new URL('../', import.meta.url));
const capacitor = fileURLToPath(new URL('../node_modules/@capacitor/cli/bin/capacitor', import.meta.url));

if (!existsSync(capacitor)) {
  console.error('Install the pinned dependencies with npm ci first.');
  process.exit(1);
}

function run(action) {
  const result = spawnSync(process.execPath, [capacitor, action, platform], {
    cwd: project,
    stdio: 'inherit',
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

const nativeProject = new URL('../' + platform + '/', import.meta.url);
if (!existsSync(nativeProject)) run('add');
else run('sync');
if (process.argv.includes('--open')) run('open');
