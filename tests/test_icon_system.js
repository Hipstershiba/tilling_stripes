// tests/test_icon_system.js
// Guards the single-source icon system: registry invariants, rendered markup,
// static slots in index.html and the absence of hand-written SVGs elsewhere.
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const baseDir = path.resolve(__dirname, '..');
const format = require('../core/ui_format.js');
const html = fs.readFileSync(path.join(baseDir, 'index.html'), 'utf8');

console.log('--- Testing shared icon system ---');

// 1. Registry names are unique, lowercase camelCase and resolve to markup.
const names = format.iconNames();
assert(names.length >= 80, `Icon registry is unexpectedly small (${names.length})`);
for (const name of names) {
  assert(/^[a-z][a-zA-Z0-9]*$/.test(name), `Icon name must be camelCase: ${name}`);
  assert(format.hasIcon(name));
  assert(format.icon(name).length > 0, `Icon must render: ${name}`);
}
assert.equal(new Set(names).size, names.length, 'Icon names are unique');

// 2. One glyph, one meaning. Aliases are explicit and intentional.
const ALIAS_GROUPS = [['flipX', 'mirror', 'symmetry']];
const sameAliasGroup = (a, b) => ALIAS_GROUPS.some((group) => group.includes(a) && group.includes(b));
const glyphOwners = new Map();
for (const name of names) {
  const glyph = format.ICON_PATHS[name];
  assert(!glyphOwners.has(glyph) || sameAliasGroup(name, glyphOwners.get(glyph)),
    `Icon "${name}" duplicates the glyph of "${glyphOwners.get(glyph)}" without an alias entry`);
  glyphOwners.set(glyph, name);
}

// 3. Rendered markup invariants.
const defaultMarkup = format.icon('plus');
assert(defaultMarkup.includes('viewBox="0 0 24 24"'));
assert(defaultMarkup.includes('stroke-width="1.75"'), '16px icons keep the 1.75 stroke');
assert(defaultMarkup.includes('stroke-linecap="round"') && defaultMarkup.includes('stroke-linejoin="round"'));
assert(defaultMarkup.includes('aria-hidden="true"') && defaultMarkup.includes('focusable="false"'));
assert(defaultMarkup.includes('data-icon="plus"'));
assert(defaultMarkup.includes('width="16"') && defaultMarkup.includes('height="16"'));
for (const [size, stroke] of [[12, '2.33'], [14, '2'], [18, '1.56'], [22, '1.27']]) {
  const markup = format.icon('plus', size);
  assert(markup.includes(`width="${size}"`) && markup.includes(`height="${size}"`));
  assert(markup.includes(`stroke-width="${stroke}"`), `${size}px icons use a ${stroke} optical stroke`);
}
assert.equal(format.icon('<script>'), '', 'Unknown icon names cannot inject markup');
assert.equal(format.icon('constructor'), '', 'Prototype keys are not icons');
assert.equal(format.icon(''), '');

// 4. Static slots in index.html: valid names, system sizes, no leftover SVGs.
const slots = [...html.matchAll(/data-icon-slot="([^"]+)"(?: data-icon-size="(\d+)")?/g)];
assert(slots.length >= 100, `index.html must use icon slots (found ${slots.length})`);
for (const [, name, size] of slots) {
  assert(format.hasIcon(name), `index.html references an unknown icon: ${name}`);
  if (size) assert(['12', '14', '18'].includes(size), `Icon size must come from the scale: ${size}`);
}
assert(!/<svg\b/.test(html), 'index.html must not carry hand-written SVG icons');
assert(!/stroke-width=/.test(html), 'index.html must not set icon strokes');

// 5. Only the registry defines SVG markup.
const vm = require('vm');
const allowedSvgSources = new Set([
  'core/ui_format.js',
  'core/vector_boolean.js',
  'core/library_export.js'
].map((p) => path.normalize(p)));
function collectAll(dirRel, extensions) {
  const rootDir = path.join(baseDir, dirRel);
  if (!fs.existsSync(rootDir)) return [];
  const out = [];
  for (const entry of fs.readdirSync(rootDir, { withFileTypes: true })) {
    const rel = path.join(dirRel, entry.name);
    if (entry.isDirectory()) out.push(...collectAll(rel, extensions));
    else if (extensions.some((ext) => entry.name.endsWith(ext))) out.push(rel);
  }
  return out;
}
const jsIconSources = ['sketch.js', 'ui_info.js', ...collectAll('core', ['.js'])]
  .filter((rel) => !allowedSvgSources.has(path.normalize(rel)));
for (const rel of jsIconSources) {
  const code = fs.readFileSync(path.join(baseDir, rel), 'utf8');
  assert(!/<svg\b/i.test(code), `${rel} must use UiFormat.icon instead of inline <svg> markup`);
}
const cssSources = ['style.css', ...collectAll('core', ['.css'])];
for (const rel of cssSources) {
  const css = fs.readFileSync(path.join(baseDir, rel), 'utf8');
  assert(!/mask\s*:[^;]*url\([^)]*data:image\/svg\+xml/i.test(css),
    `${rel} must not use CSS mask SVG data URIs as icons`);
  assert(!/border-right:[^;]+;\s*border-bottom:[^;]+;\s*transform:\s*rotate\(/i.test(css),
    `${rel} must not draw CSS-border chevrons; use UiFormat vector icons`);
}

// 6. Hydration contract: slots carry the registry name and the size scale only.
assert.strictEqual(typeof format.hydrateIcons, 'function');
assert.strictEqual(typeof format.iconSlot, 'function');
assert(format.iconSlot('plus').includes('data-icon-slot="plus"'));
assert(format.iconSlot('plus', 18).includes('data-icon-size="18"'));
assert.strictEqual(format.hydrateIcons(), 0, 'Hydration without a DOM is a no-op');

// 7. Zero-Emoji Governance Gate (8th Invariant).
// Note: Frente 1 of docs/design/PLANO_EXECUCAO_SPECTRUM_V3.md will escalate UI code files
// to full /\p{Extended_Pictographic}/gu + Unicode UI glyph prohibition + strict <svg\b ban
// across all core/*.js and 100% tools/icon_board.html parity once legacy UI glyphs are migrated.
function collectFiles(dirRel, extensions) {
  const rootDir = path.join(baseDir, dirRel);
  if (!fs.existsSync(rootDir)) return [];
  const out = [];
  for (const entry of fs.readdirSync(rootDir, { withFileTypes: true })) {
    const rel = path.join(dirRel, entry.name);
    if (entry.isDirectory()) out.push(...collectFiles(rel, extensions));
    else if (extensions.some((ext) => entry.name.endsWith(ext))) out.push(rel);
  }
  return out;
}

const docFiles = [
  'AGENTS.md',
  'GEMINI.md',
  'README.md',
  'docs/README.md',
  'docs/MANUAL_MANUTENCAO.md',
  ...collectFiles('docs/design', ['.md']),
  ...collectFiles('.agents/skills', ['.md'])
];
const docEmojiHits = [];
for (const rel of docFiles) {
  const content = fs.readFileSync(path.join(baseDir, rel), 'utf8');
  const matches = [...content.matchAll(/\p{Extended_Pictographic}/gu)].map((m) => m[0]);
  if (matches.length > 0) docEmojiHits.push(`${rel}: ${[...new Set(matches)].join(' ')}`);
}
assert.deepStrictEqual(docEmojiHits, [], `Living governance/design docs must not contain emojis or pictographs: ${docEmojiHits.join('; ')}`);

const uiFiles = [
  'index.html',
  'sketch.js',
  'ui_info.js',
  'style.css',
  'tools/icon_board.html',
  'scripts/generate_screenshots_r4_1.js',
  ...collectFiles('core', ['.js', '.css'])
];
const uiEmojiHits = [];
const unicodeIconRe = /[\u2713\u2013\u22EE\u00BB\u00AB\u2191\u2192\u2193\u2190\u21C4\u21C5\u2921\u2922\u21BB\u21BA\u2194\u2195\u2B21\u21B6\u25C9\u2303\u2304\u2212]/gu;
const unicodeGlyphHits = [];
for (const rel of uiFiles) {
  const content = fs.readFileSync(path.join(baseDir, rel), 'utf8');
  const pictoMatches = [...content.matchAll(/\p{Extended_Pictographic}|\p{Emoji_Presentation}/gu)].map((m) => m[0]);
  if (pictoMatches.length > 0) uiEmojiHits.push(`${rel}: ${[...new Set(pictoMatches)].join(' ')}`);
  const glyphMatches = [...content.matchAll(unicodeIconRe)].map((m) => m[0]);
  if (glyphMatches.length > 0) unicodeGlyphHits.push(`${rel}: ${[...new Set(glyphMatches)].join(' ')}`);
}
assert.deepStrictEqual(uiEmojiHits, [], `Active UI code and scripts must not contain emoji or pictographic characters: ${uiEmojiHits.join('; ')}`);
assert.deepStrictEqual(unicodeGlyphHits, [], `Active UI code must use UiFormat icons instead of Unicode UI glyphs: ${unicodeGlyphHits.join('; ')}`);

// 8. tools/icon_board.html 100% parity with UiFormat.iconNames().
const boardHtml = fs.readFileSync(path.join(baseDir, 'tools/icon_board.html'), 'utf8');
const boardScriptMatch = boardHtml.match(/<script>\s*([\s\S]*?)<\/script>/);
assert(boardScriptMatch, 'tools/icon_board.html must contain its inline render script');
const renderedNames = [];
const makeBoardEl = () => ({
  className: '', textContent: '', style: {}, children: [],
  set innerHTML(val) {
    const m = String(val).match(/data-icon="([^"]+)"/);
    if (m) renderedNames.push(m[1]);
  },
  appendChild(child) { this.children.push(child); return child; }
});
const boardDoc = {
  getElementById: (id) => (id === 'board' ? makeBoardEl() : null),
  createElement: () => makeBoardEl()
};
vm.runInNewContext(boardScriptMatch[1], {
  document: boardDoc,
  window: { UiFormat: format }
});
const renderedUnique = [...new Set(renderedNames)].sort();
assert.deepStrictEqual(renderedUnique, [...names].sort(),
  'tools/icon_board.html must render 100% of UiFormat.iconNames()');

console.log(`✓ ${names.length} registered icons, ${slots.length} hydrated slots, 100% icon_board parity, no duplicated glyphs, zero emojis/Unicode UI icons across ${docFiles.length} docs and ${uiFiles.length} UI files.`);
console.log('--- ALL ICON SYSTEM CHECKS PASSED! ---');
