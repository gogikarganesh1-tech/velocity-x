import './cache.mjs';
import { cp, writeFile } from 'node:fs/promises';

const src = new URL('../dist/', import.meta.url),
  dest = new URL('../docs/', import.meta.url);
await cp(src, dest, { recursive: true });
await writeFile(new URL('.nojekyll', dest), '');
