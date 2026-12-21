import { readdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root = fileURLToPath(new URL('../dist/', import.meta.url));
async function walk(dir) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const f = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(f)));
    else if (e.name !== 'sw.js') out.push(f);
  }
  return out;
}
const files = (await walk(root)).sort(),
  hash = createHash('sha256');
hash.update(await readFile(new URL('./sw-source.js', import.meta.url)));
for (const f of files)
  hash.update(path.relative(root, f).split(path.sep).join('/')).update(await readFile(f));
const name = 'velocity-x-' + hash.digest('hex').slice(0, 12);
const worker = await readFile(new URL('./sw-source.js', import.meta.url), 'utf8');
const urls = files.map((f) => './' + path.relative(root, f).split(path.sep).join('/'));
await writeFile(
  path.join(root, 'sw.js'),
  `const version=${JSON.stringify(name)};const files=${JSON.stringify(urls)};\n${worker}`,
);
console.log(urls.length + ' assets · ' + name);
