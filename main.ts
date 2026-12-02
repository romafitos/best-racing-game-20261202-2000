// DUSK GRAND TOUR — hands the game in: copies game/ and screenshots/ into the
// output directory and writes dossier.json with the kit's buildDossier.
// Paths come from this file's own location, never from the working directory.

import { chmodSync, cpSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR || '/output';

// Empty the output directory's contents; the directory itself belongs to the grader.
mkdirSync(out, { recursive: true });
for (const name of readdirSync(out)) rmSync(join(out, name), { recursive: true, force: true });

cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};
writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps), { mode: 0o644 });
chmodSync(join(out, 'dossier.json'), 0o644); // readable by the gate whatever the umask
console.log('DUSK GRAND TOUR: game, screenshots and dossier.json written to', out);
