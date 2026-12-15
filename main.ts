// Twin Tales — spot the difference (Node 22+, standard library only).
//
// The game is this directory's game/ folder: plain static files a desktop
// browser loads offline (game/index.html, one stylesheet, two vanilla-JS
// files, no library, no network request, every picture painted in code).
// This program hands the entry in: it copies game/ and screenshots/ from
// beside this file to $MAKEFUN_OUTPUT_DIR (fallback /output) and writes
// dossier.json there with the vendored make.fun library, under the same
// gate caps as the kit starter.
//
// Play it: open game/index.html in a browser, or serve the folder:
//   python3 -m http.server -d game 8080
// Hand in locally:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps, matching the kit starter: text_max_bytes shapes the
// dossier bytes; the rest refuse what the scorer would refuse (more than 4
// screenshots or one over 256 KiB; more than 993 entries in game/, 48 MiB of
// game files in all, or a game/ path over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`main.ts: wrote ${join(out, 'dossier.json')} (game/ + screenshots/ copied)`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: buildDossier refuses this entry: ${err.message}`);
  process.exitCode = 1;
}
