// tests/test_circuits_and_custom_tiles.js
// Validates universal topological classification (built-ins + custom tiles >= 85),
// global continuous symmetry domain (blockSymmetryMode: 'none') across all 3 methods,
// SCMS circuit synthesis, D4 invariance, frozen seed integration and fallbacks.

const assert = require('assert');
const path = require('path');

global.window = {};
require(path.join(__dirname, '../core/d4_symmetry.js'));
require(path.join(__dirname, '../core/vector_renderer.js'));
require(path.join(__dirname, '../core/d4_detect.js'));
require(path.join(__dirname, '../core/tile_library.js'));
require(path.join(__dirname, '../core/library_compiler.js'));
require(path.join(__dirname, '../core/library_store.js'));
require(path.join(__dirname, '../core/tile_registry.js'));
const EdgeSignatures = require(path.join(__dirname, '../core/tile_edge_signatures.js'));
require(path.join(__dirname, '../core/mosaic_engine.js'));

const { D4_TRANSFORMS } = window.D4Symmetry;
const { TileLibrary, TileRegistry, MosaicEngine } = window;
const { generateMosaic, generateMosaicWithFrozen, isMosaicD4Invariant, computeMosaicEdgeStats } = MosaicEngine;

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function picker(seed) {
  const rnd = mulberry32(seed);
  return (arr) => arr[Math.floor(rnd() * arr.length)];
}

console.log('--- Testing SCMS circuits, global domain & universal custom tiles ---');

// 1. getOrientedProfile preserves non-empty regionRuns across all 8 D4 transforms
for (const baseId of [0, 7, 21, 25, 27]) {
  for (const g of D4_TRANSFORMS) {
    const prof = EdgeSignatures.getOrientedProfile(baseId, g);
    for (const side of EdgeSignatures.SIDES) {
      assert.ok(Array.isArray(prof.sides[side].regionRuns) && prof.sides[side].regionRuns.length > 0,
        `tile #${baseId} under ${g} (${side}) must preserve regionRuns`);
    }
  }
}
console.log('✓ Oriented profiles preserve regionRuns across all 8 D4 transforms.');

// 2. fillRule isolation in recorder: evenodd shape must not leak to subsequent nonzero shape
const rec = EdgeSignatures._createRecorder();
rec.fill();
rec.noStroke();
rec.fillRule('evenodd');
rec.beginShape();
rec.vertex(-0.3, -0.3); rec.vertex(0.3, -0.3); rec.vertex(0.3, 0.3); rec.vertex(-0.3, 0.3);
rec.endShape('CLOSE');
// Next shape without explicit fillRule('evenodd') should respect style reset via VectorRenderer
const { createVariantRenderer } = window.VectorRenderer;
const mixedRenderer = createVariantRenderer({
  shapes: [
    {
      id: 's1', type: 'path', closed: true, fill: true, stroke: false, fillRule: 'evenodd',
      contours: [
        [{ x: -0.4, y: -0.4 }, { x: 0.4, y: -0.4 }, { x: 0.4, y: 0.4 }, { x: -0.4, y: 0.4 }],
        [{ x: -0.2, y: -0.2 }, { x: 0.2, y: -0.2 }, { x: 0.2, y: 0.2 }, { x: -0.2, y: 0.2 }]
      ]
    },
    {
      id: 's2', type: 'rect', x: -0.1, y: -0.1, w: 0.2, h: 0.2, fill: true, stroke: false
    }
  ]
}, 'id');
const rec2 = EdgeSignatures._createRecorder();
mixedRenderer(rec2, 1000, 1000, 0, '#000');
assert.strictEqual(rec2.shapes[0].fillRule, 'evenodd');
assert.strictEqual(rec2.shapes[1].fillRule, 'nonzero', 'fillRule must reset to nonzero on subsequent shapes');
assert.strictEqual(EdgeSignatures._pointInRecorder(rec2, 0, 0), true, 'center square must stay filled');
assert.strictEqual(EdgeSignatures._pointInRecorder(rec2, 150, 0), false, 'evenodd ring gap must stay empty');
console.log('✓ fillRule resets cleanly per shape in VectorRenderer and EdgeSignatures recorder.');

// 3. Built-in topological classification sanity (no false friends in connectors)
const topo0 = EdgeSignatures.getTileTopology(0);
assert.strictEqual(topo0.role, 'connector');
assert.strictEqual(topo0.isStraight, true);

const topo25 = EdgeSignatures.getTileTopology(25);
assert.strictEqual(topo25.role, 'connector');
assert.strictEqual(topo25.isStraight, true);
assert.strictEqual(topo25.canImplicitWeave, true, '#25 parallel stripes must allow implicit over-under weave');

const topo27 = EdgeSignatures.getTileTopology(27);
assert.strictEqual(topo27.role, 'connector');
assert.strictEqual(topo27.isCorner, true);

const topo21 = EdgeSignatures.getTileTopology(21);
assert.strictEqual(topo21.role, 'junction');

const topo73 = EdgeSignatures.getTileTopology(73);
assert.strictEqual(topo73.role, 'focal');
assert.strictEqual(topo73.isCornerPetal, true);
assert.strictEqual(topo73.petalCorner, 'br');

const topo79 = EdgeSignatures.getTileTopology(79);
assert.strictEqual(topo79.role, 'focal', 'tangential circle #79 must be focal, not a structural connector');

const topo84 = EdgeSignatures.getTileTopology(84);
assert.strictEqual(topo84.role, 'empty');
console.log('✓ Built-in topological roles classified accurately.');

// 4. Global continuous domain (blockSymmetryMode: 'none') across classic, edge_match & circuits
const builtinIds = Array.from({ length: 85 }, (_, i) => i);
for (const genMode of ['classic', 'edge_match', 'circuits']) {
  for (const symMode of ['mandala_d4', 'rotational_c4', 'bilateral_d2', 'kaleidoscope']) {
    const m12 = generateMosaic({
      rows: 3, cols: 3, subdivision: 2,
      gridSymmetryMode: symMode,
      blockSymmetryMode: 'none',
      syncBlockSymmetry: false,
      generationMode: genMode,
      edgeVariability: 0.3,
      circuitClosure: 0.85,
      circuitWeave: 0.55,
      circuitFocal: 0.65,
      allowedTiles: builtinIds
    }, picker(1024));
    assert.strictEqual(m12.blockSymmetryMode, 'none');
    assert.strictEqual(m12.globalSymmetryDomain, true);
    assert.strictEqual(isMosaicD4Invariant(m12), true, `${genMode} + ${symMode} (12x12 global) must be invariant`);

    // Also test 10x10 global (5x5 blocks of 2x2) like Reference 2!
    const m10 = generateMosaic({
      rows: 5, cols: 5, subdivision: 1,
      gridSymmetryMode: symMode,
      blockSymmetryMode: 'none',
      syncBlockSymmetry: false,
      generationMode: genMode,
      edgeVariability: 0.3,
      allowedTiles: builtinIds
    }, picker(2024));
    assert.strictEqual(isMosaicD4Invariant(m10), true, `${genMode} + ${symMode} (10x10 global) must be invariant`);
  }
}
console.log('✓ Global continuous domain (blockSymmetryMode: none) passes D4 invariance across all 3 methods and 10x10 / 12x12 grids.');

// 5. Circuits generation quality, determinism, frozen cells, and fallbacks
const classicRef = generateMosaic({
  rows: 3, cols: 3, subdivision: 2,
  gridSymmetryMode: 'mandala_d4', blockSymmetryMode: 'none', syncBlockSymmetry: false,
  generationMode: 'classic', allowedTiles: builtinIds
}, picker(1024));
const classicStats = computeMosaicEdgeStats(classicRef, EdgeSignatures);
const circuitsRef = generateMosaic({
  rows: 3, cols: 3, subdivision: 2,
  gridSymmetryMode: 'mandala_d4', blockSymmetryMode: 'none', syncBlockSymmetry: false,
  generationMode: 'circuits', edgeVariability: 0.3, circuitClosure: 0.85, circuitWeave: 0.55, circuitFocal: 0.65,
  allowedTiles: builtinIds
}, picker(1024));
assert.strictEqual(circuitsRef.generationMode, 'circuits');
assert.ok(circuitsRef.edgeMatchStats.average > classicStats.average + 0.2,
  `circuits (${circuitsRef.edgeMatchStats.average.toFixed(3)}) must strongly outperform classic (${classicStats.average.toFixed(3)})`);
assert.ok(circuitsRef.edgeMatchStats.fillPairs > 0);

const circuitsAgain = generateMosaic({
  rows: 3, cols: 3, subdivision: 2,
  gridSymmetryMode: 'mandala_d4', blockSymmetryMode: 'none', syncBlockSymmetry: false,
  generationMode: 'circuits', edgeVariability: 0.3, circuitClosure: 0.85, circuitWeave: 0.55, circuitFocal: 0.65,
  allowedTiles: builtinIds
}, picker(1024));
const serialize = (m) => m.blocks.map((b) => b.cells.map((r) => r.map((c) => `${c.baseTileId}:${c.transform}`).join(',')).join(';')).join('|');
assert.strictEqual(serialize(circuitsRef), serialize(circuitsAgain), 'circuits mode must be deterministic for seeded picker');

const frozen = new Map([['1,1,0,0', { baseTileId: 25, transform: 'id', tileId: 25 }]]);
const circuitsFrozen = generateMosaicWithFrozen({
  rows: 3, cols: 3, subdivision: 2,
  gridSymmetryMode: 'mandala_d4', blockSymmetryMode: 'none', syncBlockSymmetry: false,
  generationMode: 'circuits', allowedTiles: builtinIds
}, picker(42), frozen);
assert.strictEqual(circuitsFrozen.grid[1][1].cells[0][0].tileId, 25, 'frozen cell must remain fixed in circuits mode');

const circuitsEmpty = generateMosaic({
  rows: 2, cols: 2, subdivision: 2,
  gridSymmetryMode: 'mandala_d4', blockSymmetryMode: 'none', syncBlockSymmetry: false,
  generationMode: 'circuits', allowedTiles: []
}, picker(1));
assert.ok(circuitsEmpty.blocks.every((b) => b.cells.every((r) => r.every((c) => c.tileId === 84))));

const circuitsFocalOnly = generateMosaic({
  rows: 2, cols: 2, subdivision: 2,
  gridSymmetryMode: 'mandala_d4', blockSymmetryMode: 'none', syncBlockSymmetry: false,
  generationMode: 'circuits', allowedTiles: [71, 72, 73, 74]
}, picker(7));
assert.strictEqual(isMosaicD4Invariant(circuitsFocalOnly), true);
console.log('✓ Circuits generation quality, determinism, frozen seeds and fallbacks verified.');

// 6. Custom tiles (>= 85) compiled via LibraryCompiler contribute to ALL generation methods!
const baseDoc = TileLibrary.cloneDefaultLibrary();
const S = 1 / 6;
const T = 1 / 3;
baseDoc.families.push(
  // Custom over-under weave bridge (1/3 horizontal overpass + 2 vertical stubs separated by gap)
  {
    id: 'custom-weave-13',
    name: 'Ponte Custom 1/3',
    groupId: 'grp-ribbons',
    builtIn: false,
    shapes: [
      { id: 'w1', type: 'rect', x: -0.5, y: -S, w: 1, h: T, fill: true, stroke: false },
      { id: 'w2', type: 'rect', x: -S, y: -0.5, w: T, h: 0.22, fill: true, stroke: false },
      { id: 'w3', type: 'rect', x: -S, y: 0.28, w: T, h: 0.22, fill: true, stroke: false }
    ]
  },
  // Custom 1/3 semicircular terminal on left edge
  {
    id: 'custom-terminal-13',
    name: 'Terminal Custom 1/3',
    groupId: 'grp-ribbons',
    builtIn: false,
    shapes: [
      { id: 't1', type: 'rect', x: -0.5, y: -S, w: 0.4, h: T, fill: true, stroke: false },
      { id: 't2', type: 'ellipse', cx: -0.1, cy: 0, rx: S, ry: S, w: T, h: T, fill: true, stroke: false }
    ]
  },
  // Custom 1/4-width grammar family (straight + 90 deg corner)
  {
    id: 'custom-qtr-straight',
    name: 'Fita 1/4 Reta',
    groupId: 'grp-ribbons',
    builtIn: false,
    shapes: [{ id: 'q1', type: 'rect', x: -0.5, y: -0.25, w: 1, h: 0.5, fill: true, stroke: false }]
  },
  {
    id: 'custom-qtr-corner',
    name: 'Fita 1/4 Curva',
    groupId: 'grp-ribbons',
    builtIn: false,
    shapes: [
      { id: 'qc1', type: 'rect', x: -0.5, y: -0.25, w: 0.75, h: 0.5, fill: true, stroke: false },
      { id: 'qc2', type: 'rect', x: -0.25, y: -0.5, w: 0.5, h: 0.75, fill: true, stroke: false }
    ]
  },
  // Custom corner petal with evenodd hollow
  {
    id: 'custom-petal-hollow',
    name: 'Pétala Vazada',
    groupId: 'grp-motifs',
    builtIn: false,
    shapes: [{
      id: 'p1', type: 'path', closed: true, fill: true, stroke: false, fillRule: 'evenodd',
      contours: [
        [{ x: 0.05, y: 0.05 }, { x: 0.44, y: 0.05 }, { x: 0.44, y: 0.44 }, { x: 0.05, y: 0.44 }],
        [{ x: 0.17, y: 0.17 }, { x: 0.32, y: 0.17 }, { x: 0.32, y: 0.32 }, { x: 0.17, y: 0.32 }]
      ]
    }]
  }
);

try {
  TileRegistry.rebuildRegistry(baseDoc);
  EdgeSignatures.clearCache();

  const weaveFam = TileRegistry.getFamilyById('custom-weave-13');
  const termFam = TileRegistry.getFamilyById('custom-terminal-13');
  const qStrFam = TileRegistry.getFamilyById('custom-qtr-straight');
  const qCorFam = TileRegistry.getFamilyById('custom-qtr-corner');
  const petalFam = TileRegistry.getFamilyById('custom-petal-hollow');

  assert.ok(weaveFam && termFam && qStrFam && qCorFam && petalFam, 'all custom families must compile');
  assert.ok(weaveFam.tileIds[0] >= 85);

  const weaveTopo = EdgeSignatures.getTileTopology(weaveFam.tileIds[0]);
  assert.strictEqual(weaveTopo.role, 'crossing');
  assert.strictEqual(weaveTopo.crossingKind, 'weave_explicit', 'custom bridge must be detected as weave_explicit');

  const termTopo = EdgeSignatures.getTileTopology(termFam.tileIds[0]);
  assert.strictEqual(termTopo.role, 'terminal', 'custom cap must be detected as terminal');

  const qStrTopo = EdgeSignatures.getTileTopology(qStrFam.tileIds[0]);
  const qCorTopo = EdgeSignatures.getTileTopology(qCorFam.tileIds[0]);
  assert.strictEqual(qStrTopo.role, 'connector');
  assert.strictEqual(qStrTopo.isStraight, true);
  assert.strictEqual(qCorTopo.role, 'connector');
  assert.strictEqual(qCorTopo.isCorner, true);
  assert.strictEqual(qStrTopo.primaryGrammarKey, qCorTopo.primaryGrammarKey, '1/4 custom family must discover shared port grammar');

  const petalTopo = EdgeSignatures.getTileTopology(petalFam.tileIds[0]);
  assert.strictEqual(petalTopo.role, 'focal');
  assert.strictEqual(petalTopo.isCornerPetal, true, 'custom hollow corner petal must be detected as corner petal');

  // Verify a mosaic built ONLY from the custom 1/4 grammar + custom petal generates cleanly in circuits mode
  const customOnlyAllowed = [...qStrFam.tileIds, ...qCorFam.tileIds, ...petalFam.tileIds];
  const customOnlyClassic = generateMosaic({
    rows: 3, cols: 3, subdivision: 2,
    gridSymmetryMode: 'mandala_d4', blockSymmetryMode: 'none', syncBlockSymmetry: false,
    generationMode: 'classic', allowedTiles: customOnlyAllowed
  }, picker(77));
  const customOnlyClassicStats = computeMosaicEdgeStats(customOnlyClassic, EdgeSignatures);
  const customOnlyMosaic = generateMosaic({
    rows: 3, cols: 3, subdivision: 2,
    gridSymmetryMode: 'mandala_d4', blockSymmetryMode: 'none', syncBlockSymmetry: false,
    generationMode: 'circuits', edgeVariability: 0.3, circuitClosure: 0.9, circuitFocal: 0.85,
    allowedTiles: customOnlyAllowed
  }, picker(77));
  assert.strictEqual(isMosaicD4Invariant(customOnlyMosaic), true);
  const usedCustomIds = new Set(customOnlyMosaic.blocks.flatMap((b) => b.cells.flatMap((r) => r.map((c) => c.baseTileId))));
  assert.ok([...usedCustomIds].some((id) => id >= 85), 'circuits mode must synthesize mosaics from pure custom grammars');
  assert.ok(customOnlyMosaic.edgeMatchStats.average > customOnlyClassicStats.average + 0.1,
    `custom-only circuits (${customOnlyMosaic.edgeMatchStats.average.toFixed(3)}) must beat classic (${customOnlyClassicStats.average.toFixed(3)})`);
  assert.ok(customOnlyMosaic.edgeMatchStats.fillPairs > 0);

  // Verify custom weave bridge & terminal participate when included in full catalog
  const fullPlusCustom = Array.from({ length: TileRegistry.TILE_RENDERERS.length }, (_, i) => i);
  let sawCustomTile = false;
  for (const seed of [10, 20, 30, 40, 50]) {
    const m = generateMosaic({
      rows: 3, cols: 3, subdivision: 2,
      gridSymmetryMode: 'mandala_d4', blockSymmetryMode: 'none', syncBlockSymmetry: false,
      generationMode: 'circuits', edgeVariability: 0.65, circuitClosure: 0.45, circuitWeave: 0.9, circuitFocal: 0.85,
      allowedTiles: fullPlusCustom
    }, picker(seed));
    assert.strictEqual(isMosaicD4Invariant(m), true);
    if (m.blocks.some((b) => b.cells.some((r) => r.some((c) => c.baseTileId >= 85)))) {
      sawCustomTile = true;
    }
  }
  assert.ok(sawCustomTile, 'custom weave/terminal/1-4/petal tiles must actively participate in circuits generation');
  console.log('✓ Custom tiles (>= 85) are dynamically classified and actively used across mosaic generation.');
} finally {
  // Restore built-in catalog cleanly
  TileRegistry.rebuildRegistry(TileLibrary.cloneDefaultLibrary());
  EdgeSignatures.clearCache();
}

// 7. Regression guard: pre-setup blur/keyup handlers in sketch.js must not throw when redraw is undefined
const fs = require('fs');
const vm = require('vm');
const sketchSrc = fs.readFileSync(path.join(__dirname, '../sketch.js'), 'utf8');
const blurBlockStart = sketchSrc.indexOf("if (typeof window.addEventListener === 'function') {");
assert.ok(blurBlockStart > -1, 'top-level blur/keyup block must exist in sketch.js');
const blurBlockEnd = sketchSrc.indexOf('\n}', blurBlockStart) + 2;
const listeners = {};
const blurCtx = vm.createContext({
  window: {
    addEventListener(type, fn) { listeners[type] = fn; }
  },
  document: {
    body: { classList: { remove() {} } },
    getElementById: () => ({ classList: { remove() {} } })
  },
  StudioState: { isPanning: true, isSpaceDown: true, isAltDown: true, isShiftDown: true },
  cancelToolGesture() {},
  syncCanvasCursor() {},
  redraw: undefined
});
vm.runInContext(sketchSrc.slice(blurBlockStart, blurBlockEnd), blurCtx);
assert.doesNotThrow(() => listeners.blur(), 'pre-setup window blur handler must not throw before p5 defines redraw()');
console.log('✓ Pre-setup window blur handler safely guards undefined redraw().');

console.log('--- ALL CIRCUITS & UNIVERSAL CUSTOM TILES CHECKS PASSED! ---');
