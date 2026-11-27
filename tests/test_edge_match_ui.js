// tests/test_edge_match_ui.js
// Proves the generation method controls exist cleanly, wire to StudioState & MosaicEngine,
// and that document snapshot + v3 persistence carry all generation parameters.

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const sketch = fs.readFileSync(path.join(root, 'sketch.js'), 'utf8');

console.log('--- Testing multi-method generation & edge-match UI wiring ---');

const methodMatches = html.match(/id=["']topMethodControl["']/g) || [];
assert.strictEqual(methodMatches.length, 1, 'topMethodControl must exist exactly once');
for (const mode of ['classic', 'edge_match', 'circuits']) {
  const start = html.indexOf('id="topMethodControl"');
  const slice = html.slice(start, start + 1200);
  assert.ok(slice.includes(`data-gen-mode="${mode}"`), `topMethodControl must expose mode ${mode}`);
}
assert.ok(!html.includes('id="dockMethodGrid"'), 'redundant #dockMethodGrid inside #panel-generator must be absent');
assert.ok(html.indexOf('core/tile_edge_signatures.js') < html.indexOf('core/mosaic_engine.js'),
  'edge signatures must load before the mosaic engine');
assert.ok(html.includes('id="propsTabGenerator"'), 'Método tab must exist in #propertiesTabs');
assert.ok(html.includes('id="panel-generator"'), '#panel-generator tabpanel must exist');
assert.ok(html.includes('<option value="none">Livre</option>'), '#blockSymmetrySelect must include Livre (none)');
console.log('✓ Method switchers, Método tab, Livre block option and script order are valid.');

for (const [id, title] of [
  ['edgeVariabilityInput', 'Variabilidade do encaixe'],
  ['circuitClosureInput', 'Fechamento de circuitos e meandros'],
  ['circuitWeaveInput', 'Entrelaçamento de pontes sobre e sob'],
  ['circuitFocalInput', 'Motivos focais e pétalas nos vãos']
]) {
  const matches = html.match(new RegExp(`id=["']${id}["']`, 'g')) || [];
  assert.strictEqual(matches.length, 1, `${id} must exist exactly once`);
  assert.ok(new RegExp(`<input[^>]*id=["']${id}["'][^>]*min=["']0["'][^>]*max=["']100["']`).test(html),
    `${id} must run from 0 to 100 percent`);
  assert.ok(html.includes(`title="${title}"`), `${id} container must reveal "${title}" on hover`);
}
assert.ok(/<output[^>]*id=["']edgeVariabilityValue["'][^>]*for=["']edgeVariabilityInput["']/.test(html),
  'edgeVariabilityInput must expose its numeric readout');
console.log('✓ All generation adjustment fields (Variedade, Fecho, Trama, Focos) are present.');

function extractFunction(name) {
  const start = sketch.indexOf(`function ${name}(`);
  assert.ok(start >= 0, `${name} must exist in sketch.js`);
  const end = sketch.indexOf('\n}', start);
  assert.ok(end > start, `${name} must be a complete function`);
  return sketch.slice(start, end + 2);
}

let regenerations = 0;
const context = {
  StudioState: {
    generationMode: 'classic',
    edgeMatch: false,
    syncBlockSymmetry: true,
    blockSymmetryMode: 'mandala_d4',
    paddingRatio: 0.05
  },
  regenerateMosaic: () => { regenerations++; }
};
vm.createContext(context);
vm.runInContext(extractFunction('setEdgeMatchMode') + '\n' + extractFunction('setGenerationMode'), context);

assert.strictEqual(context.setEdgeMatchMode(true), true);
assert.strictEqual(context.StudioState.edgeMatch, true);
assert.strictEqual(context.StudioState.generationMode, 'edge_match');
assert.strictEqual(regenerations, 1);
assert.strictEqual(context.setEdgeMatchMode(true), false, 'unchanged state must not regenerate');
assert.strictEqual(regenerations, 1);
assert.strictEqual(context.setEdgeMatchMode(false), true);
assert.strictEqual(context.StudioState.edgeMatch, false);
assert.strictEqual(context.StudioState.generationMode, 'classic');
assert.strictEqual(regenerations, 2);

assert.strictEqual(context.setGenerationMode('circuits', { fromUser: true }), true);
assert.strictEqual(context.StudioState.generationMode, 'circuits');
assert.strictEqual(context.StudioState.edgeMatch, false);
assert.strictEqual(context.StudioState.syncBlockSymmetry, false, 'entering circuits from UI switches block symmetry to Livre');
assert.strictEqual(context.StudioState.blockSymmetryMode, 'none');
assert.strictEqual(context.StudioState.paddingRatio, 0, 'entering circuits from default 5% sets paddingRatio to 0');
assert.strictEqual(regenerations, 3);
assert.strictEqual(context.setGenerationMode('circuits'), false, 'unchanged generationMode must not regenerate');
console.log('✓ setEdgeMatchMode and setGenerationMode switch modes, apply smart defaults and regenerate only on change.');

let variabilityRegenerations = 0;
const variabilityContext = {
  StudioState: {
    generationMode: 'circuits',
    edgeMatch: false,
    edgeVariability: 0.3,
    circuitClosure: 0.80,
    circuitWeave: 0.65,
    circuitFocal: 0.55
  },
  regenerateMosaic: () => { variabilityRegenerations++; }
};
vm.createContext(variabilityContext);
vm.runInContext(
  extractFunction('clampEdgeVariability') + '\n' +
  extractFunction('clampUnitParam') + '\n' +
  extractFunction('setEdgeVariability') + '\n' +
  extractFunction('setCircuitParam'),
  variabilityContext
);
assert.strictEqual(variabilityContext.setEdgeVariability(0.55), true);
assert.strictEqual(variabilityContext.StudioState.edgeVariability, 0.55);
assert.strictEqual(variabilityRegenerations, 1);
assert.strictEqual(variabilityContext.setEdgeVariability(0.55), false, 'unchanged variability must not regenerate');
assert.strictEqual(variabilityContext.setEdgeVariability(2), true);
assert.strictEqual(variabilityContext.StudioState.edgeVariability, 1, 'variability clamps above 1');
assert.strictEqual(variabilityContext.setEdgeVariability(-1), true);
assert.strictEqual(variabilityContext.StudioState.edgeVariability, 0, 'variability clamps below 0');
assert.strictEqual(variabilityContext.setCircuitParam('circuitWeave', 0.65, 0.9), true);
assert.strictEqual(variabilityContext.StudioState.circuitWeave, 0.9);
assert.strictEqual(variabilityContext.setCircuitParam('circuitWeave', 0.65, 0.9), false);
assert.strictEqual(variabilityRegenerations, 4);
console.log('✓ setEdgeVariability and setCircuitParam clamp, regenerate only on change and drive the generator.');

const DocumentSnapshot = require(path.join(root, 'core/document_snapshot.js'));
for (const field of ['generationMode', 'edgeMatch', 'edgeVariability', 'circuitClosure', 'circuitWeave', 'circuitFocal']) {
  assert.ok(DocumentSnapshot.PARAM_FIELDS.includes(field), `${field} must be a document parameter`);
}
const params = DocumentSnapshot.collectParams({
  generationMode: 'circuits',
  edgeMatch: false,
  edgeVariability: 0.65,
  circuitClosure: 0.9,
  circuitWeave: 0.4,
  circuitFocal: 0.75,
  allowedTiles: new Set([1, 2]),
  rows: 3,
  cols: 3
});
assert.strictEqual(params.generationMode, 'circuits');
assert.strictEqual(params.circuitClosure, 0.9);
assert.strictEqual(params.circuitWeave, 0.4);
assert.strictEqual(params.circuitFocal, 0.75);
const restored = { generationMode: 'classic', edgeMatch: false, edgeVariability: 0, circuitClosure: 0, circuitWeave: 0, circuitFocal: 0 };
DocumentSnapshot.applyParams(restored, params);
assert.strictEqual(restored.generationMode, 'circuits', 'generationMode must survive undo snapshots');
assert.strictEqual(restored.edgeVariability, 0.65, 'edgeVariability must survive undo snapshots');
assert.strictEqual(restored.circuitClosure, 0.9);
assert.strictEqual(restored.circuitWeave, 0.4);
assert.strictEqual(restored.circuitFocal, 0.75);
console.log('✓ Document snapshots capture and restore generationMode and all circuit parameters.');

assert.ok((sketch.match(/edgeVariability:\s*StudioState\.edgeVariability/g) || []).length >= 5,
  'payload, history and generation calls must carry edgeVariability');
assert.ok((sketch.match(/generationMode:\s*StudioState\.generationMode/g) || []).length >= 5,
  'payload, history and generation calls must carry generationMode');
assert.ok(/saved\.edgeVariability/.test(sketch), 'applySavedStudioState must restore edgeVariability');
assert.ok(/saved\.generationMode/.test(sketch), 'applySavedStudioState must restore generationMode');
assert.ok(/saved\.blockSymmetryMode === 'none'/.test(sketch), 'applySavedStudioState must accept blockSymmetryMode === none');
console.log('✓ Persistence and generation history carry generationMode, circuit params and global block mode.');

console.log('--- ALL EDGE-MATCH & MULTI-METHOD UI CHECKS PASSED! ---');
