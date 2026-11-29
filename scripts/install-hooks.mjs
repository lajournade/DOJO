/**
 * `npm install` (script `prepare`) : branche les hooks de `.githooks/` sur ce depot.
 * Sans depot git — l'image Docker ne recoit pas `.git` —, il n'y a rien a faire.
 */
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));

if (existsSync(new URL('../.git', import.meta.url))) {
  try {
    execFileSync('git', ['config', 'core.hooksPath', '.githooks'], { cwd: root });
  } catch (err) {
    // git absent ou depot illisible : l'installation des dependances ne doit pas echouer.
    console.warn('[dojo] hooks git non installes :', err instanceof Error ? err.message : err);
  }
}
