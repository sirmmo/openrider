// Shared by the tests: the example game from disk, the invented quarter built into a city.
import { readFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadGame } from '../src/game.js';
import { buildCity } from '../src/city.js';
import { parseOsm, boxAround } from '../src/osm.js';
import { loadCity } from '../src/bundle.js';
import { makeWorld } from '../src/orders.js';
import { MINI, MINI_CITY } from './fixtures/mini.mjs';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const reader = (dir) => (name) => readFile(join(dir, name), 'utf8');
export const town = (params = {}) => loadGame(reader(join(ROOT, 'examples/town')), { params });
export function miniBundle() {
  return buildCity(parseOsm(MINI), { ...MINI_CITY, box: boxAround(MINI_CITY.lat, MINI_CITY.lon, MINI_CITY.half) });
}
export const miniCity = () => loadCity(miniBundle());
export async function miniWorld(params = { min_km: 0.05 }) {
  const G = await town(params);
  return makeWorld(G, miniCity());
}
export const LUNCH = (G) => G.days.find((d) => d.id === 'lunch');
