// Draws all pictures of the start page: node tools/art/draw.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as hero from './hero.mjs';

const out = join(dirname(fileURLToPath(import.meta.url)), '../../public/art');
mkdirSync(out, { recursive: true });
const save = (name, svg) => {
  writeFileSync(join(out, `${name}.svg`), svg);
  console.log(name, (svg.length / 1024).toFixed(0), 'KB');
};

save('range', hero.range());
save('peaks', hero.peaks());
save('lake', hero.lake());
save('shore', hero.shore());
save('island', hero.island());
save('reef-far', hero.reefFar());
save('reef', hero.reef());
save('cloud-1', hero.clouds(1));
save('cloud-2', hero.clouds(2));

for (const file of ['worlds', 'water', 'outdoors', 'games'])
  for (const [name, draw] of Object.entries(await import(`./${file}.mjs`))) save(`world-${name}`, draw());
const extras = await import('./extras.mjs');
save('map', extras.map());
save('shop', extras.shop());
