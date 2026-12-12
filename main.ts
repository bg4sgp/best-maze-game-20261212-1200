// Hand-in program for Lantern of the Sunken Vault (Node 22, standard library
// only). The game itself is the static site under game/; this program copies
// game/ and screenshots/ beside it into the output directory (/output in the
// grader, MAKEFUN_OUTPUT_DIR anywhere else) and writes dossier.json there
// with the kit's vendored buildDossier, under the bounty's own caps.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outputDir, { recursive: true });
for (const part of ['game', 'screenshots']) {
  const from = join(repoRoot, part);
  if (!existsSync(from)) throw new Error(`main.ts: ${part}/ is missing beside main.ts`);
  cpSync(from, join(outputDir, part), { recursive: true });
}
const dossier = buildDossier(outputDir, caps);
writeFileSync(join(outputDir, 'dossier.json'), dossier);
console.log(`hand-in ready in ${outputDir}: game/, screenshots/, dossier.json (${dossier.length} bytes)`);
