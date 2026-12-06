// Builds the documentation site into _site/ from docs/pages/*.md (after OpenSignalbox's
// docs/build.mjs): each page in the template, with a contents sidebar; the reference tables
// generated from the engine itself (the defaults, the edge flags, the profiles, the scripts'
// hooks and effects, the Overpass query), so they cannot drift from the code; the simulator's
// real output (docs/data/); the example game, to read and download.
//
//   cd docs && npm ci && node build.mjs     # then serve _site/ (python3 -m http.server -d ../_site)
import { readFileSync, writeFileSync, mkdirSync, cpSync, rmSync, readdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Marked } from 'marked';
import { DEFAULTS } from '../src/game.js';
import { HOOKS, CMPS, EFFECTS } from '../src/script.js';
import { F, CLASSES } from '../src/city.js';
import { WIDTHS } from '../src/bundle.js';
import { PROFILES } from '../src/route.js';
import { BODY_DEFAULTS } from '../src/rider.js';
import { ARCADE_DEFAULTS } from '../src/arcade.js';
import { cityQuery, boxAround } from '../src/osm.js';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const out = join(root, '_site');
const repo = 'https://github.com/sirmmo/openrider';
const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));

const PAGES = [
  ['index', 'Introduction'],
  ['cities', 'Cities from OpenStreetMap'],
  ['riding', 'Riding the street graph'],
  ['shift', 'The shift: orders and money'],
  ['multiplayer', 'The timeline and multiplayer'],
  ['arcade', 'Arcade rounds'],
  ['view', 'The city view'],
  ['configuring', 'Configuring a game'],
  ['rider', 'Rider'],
  ['simulator', 'The simulator'],
  ['data', 'Data and licences'],
];

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const val = (v) => `<code>${esc(typeof v === 'string' ? `"${v}"` : JSON.stringify(v))}</code>`;
const table = (head, rows) => `<div class="table"><table><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>\n${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('\n')}\n</tbody></table></div>`;
const snake = (k) => k.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
const FLAG_TEXT = {
  ONEWAY: 'one-way for cars (a → b)', BIKE_ONEWAY: 'one-way for bicycles', CONTRAFLOW: 'a one-way street bicycles may ride both ways (a contraflow lane)', WALK: 'walk the bike',
  CYCLE: 'a cycleway, or a cycle lane or track', COVERED: 'covered: a portico, an arcade, a passage', TRAM: 'tram tracks in the street', ROUGH1: 'sett, flattened cobbles', ROUGH2: 'cobblestones, gravel, dirt',
  NOCAR: 'no cars', NOBIKE: 'no bicycles', ZTL: 'the limited traffic zone', BRIDGE: 'a bridge', TUNNEL: 'a tunnel',
};

const GENERATED = {
  defaults: () => Object.entries(DEFAULTS).map(([t, o]) => table([`<code>[${t}]</code> key`, 'Default'], Object.entries(o).map(([k, v]) => [`<code>${snake(k)}</code>`, val(v)]))).join('\n'),
  flags: () => table(['Flag', 'Bit', 'Meaning'], Object.entries(F).map(([k, v]) => [`<code>${k}</code>`, v, FLAG_TEXT[k] || ''])),
  classes: () => table(['Code', 'Class', 'Width (m)'], CLASSES.map((c, i) => [i, `<code>${c}</code>`, WIDTHS[i]])),
  profiles: () => table(['Profile', 'Speed', 'Walking', 'Steps', 'Cycle lanes', 'Cobbles (sett, cobbles)', 'Climb', 'One-ways', 'Cars only', 'ZTL (s)'],
    Object.entries(PROFILES).map(([k, p]) => [`<code>${k}</code>`, p.speed, p.walk, p.steps, `×${p.cycle}`, `×${p.rough[1]}, ×${p.rough[2]}`, p.climb, p.oneway, p.cars ? 'yes' : 'no', p.ztl])),
  body: () => table(['<code>[body]</code> key', 'Default'], Object.entries(BODY_DEFAULTS).map(([k, v]) => [`<code>${snake(k)}</code>`, val(v)])),
  ARCADE: () => table(['<code>[arcade]</code> key', 'Default'], Object.entries(ARCADE_DEFAULTS).map(([k, v]) => [`<code>${snake(k)}</code>`, val(v)])),
  hooks: () => `<p>Hooks: ${HOOKS.map((h) => `<code>${h}</code>`).join(', ')}. Comparisons: ${CMPS.map((c) => `<code>${c}</code>`).join(', ')}. Effects: ${EFFECTS.map((e) => `<code>${e}</code>`).join(', ')}.</p>`,
  query: () => `<pre><code>${esc(cityQuery(boxAround(44.4942, 11.3438, 1150)))}</code></pre>`,
};
for (const f of existsSync(join(here, 'data')) ? readdirSync(join(here, 'data')) : []) {
  if (f.endsWith('.txt')) GENERATED[`file:${f.replace(/\.txt$/, '')}`] = () => `<pre class="sim">${esc(readFileSync(join(here, 'data', f), 'utf8').trimEnd())}</pre>`;
}

const slug = (text) => text.toLowerCase().replace(/<[^>]+>/g, '').replace(/&(#\d+|[a-z]+);/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const template = readFileSync(join(here, 'template.html'), 'utf8');

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const used = new Set();
for (const [name, title] of PAGES) {
  const toc = [];
  const marked = new Marked({
    renderer: {
      heading({ tokens, depth }) {
        const html = this.parser.parseInline(tokens);
        const id = slug(html);
        if (depth === 2 || depth === 3) toc.push({ depth, id, html });
        if (depth === 1) return `<h1>${html}</h1>\n`;
        return `<h${depth} id="${id}"><a class="anchor" href="#${id}" aria-hidden="true">#</a>${html}</h${depth}>\n`;
      },
    },
  });
  const md = readFileSync(join(here, 'pages', `${name}.md`), 'utf8');
  let body = marked.parse(md).replaceAll('<table>', '<div class="table"><table>').replaceAll('</table>', '</table></div>');
  body = body.replace(/<!--\s*([\w:-]+)\s*-->/g, (m, k) => {
    if (!GENERATED[k]) throw new Error(`${name}.md: nothing generates <!-- ${k} -->`);
    used.add(k);
    return GENERATED[k]();
  });
  const nav = PAGES.map(([n, t]) => `<a href="${n === 'index' ? './' : `${n}.html`}"${n === name ? ' aria-current="page"' : ''}>${t}</a>`).join('\n');
  const contents = toc.map((t) => `<a class="d${t.depth}" href="#${t.id}">${t.html.replace(/<\/?code>/g, '')}</a>`).join('\n');
  const i = PAGES.findIndex(([n]) => n === name);
  const next = PAGES[i + 1] ? `<a class="next" href="${PAGES[i + 1][0]}.html">Next: ${PAGES[i + 1][1]} →</a>` : '';
  const page = template
    .replaceAll('{{title}}', name === 'index' ? 'OpenRider' : `${title} · OpenRider`)
    .replaceAll('{{repo}}', repo)
    .replaceAll('{{version}}', version)
    .replace('{{nav}}', nav)
    .replace('{{contents}}', contents)
    .replace('{{content}}', body)
    .replace('{{next}}', next)
    .replace('{{page}}', name);
  writeFileSync(join(out, name === 'index' ? 'index.html' : `${name}.html`), page);
}
for (const k of ['defaults', 'flags', 'profiles', 'hooks', 'query', 'body']) if (!used.has(k)) throw new Error(`no page includes <!-- ${k} -->`);

cpSync(join(here, 'style.css'), join(out, 'style.css'));
cpSync(join(here, 'fonts'), join(out, 'fonts'), { recursive: true });
if (existsSync(join(here, 'img'))) cpSync(join(here, 'img'), join(out, 'img'), { recursive: true });
cpSync(join(root, 'examples', 'town'), join(out, 'examples', 'town'), { recursive: true });
writeFileSync(join(out, '.nojekyll'), '');
console.log(`_site: OpenRider ${version}, ${PAGES.length} pages`);
