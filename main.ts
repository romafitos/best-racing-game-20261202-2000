// DUSK GRAND TOUR — make.fun entry runner (Node 22, standard library only).
//
// What this file does: it takes the game in game/ (plain static files —
// index.html plus ES modules, no library, no network request) and the
// four screenshots in screenshots/, copies both into the grader's
// output directory, and writes dossier.json there — the summary the
// judge reads — using the vendored make.fun library.
//
// The output directory itself is the grader's mount point: never
// delete, move or chmod it. Only its contents are cleared first, so
// no stale file from an earlier run can leak into this entry.
// dossier.json is written with mode 0644 so the grader can read it.
//
// Run it locally with:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// (without the variable it writes to /output, as the grader does).

import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

// Paths always resolve from this file's own location, never from the
// working directory the runner happens to be started in.
const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps: only text_max_bytes shapes the dossier bytes;
// the rest refuse an entry the scorer would refuse outright.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Clear the output directory's contents (never the directory itself),
// then lay the game and its screenshots down fresh.
mkdirSync(out, { recursive: true });
for (const entry of readdirSync(out)) {
  rmSync(join(out, entry), { recursive: true, force: true });
}
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// Build the dossier from what was just copied, and hand it in.
try {
  const dossierPath = join(out, 'dossier.json');
  writeFileSync(dossierPath, buildDossier(out, caps));
  chmodSync(dossierPath, 0o644);
  console.log(`dossier.json written to ${dossierPath}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stopped at its first refusal: say so, name the caps
  // that usually trip it, and exit 1 so the grader never sees a
  // half-built entry.
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  console.error('Usual causes: more than 4 screenshots, or one over 256 KiB, or not a PNG/JPEG;');
  console.error('game/ over 993 files or 48 MiB, index.html over 1 MiB, or a path over 1000 bytes.');
  process.exitCode = 1;
}
