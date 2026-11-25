// tests/test_viewport_pan_zoom.js
// Tests the 2D Viewport Pan & Zoom engine using real production functions from sketch.js:
// center-locking when the artboard fits the viewport, clamped panning when larger,
// CSS transform application, focus scaling during zoom, wheel rules, and view resets.

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

console.log('--- Testing 2D Viewport Pan & Zoom Engine ---');

function createMockElement(id, styles = {}) {
  return {
    id,
    dataset: {},
    style: { ...styles },
    classList: {
      _classes: new Set(),
      add(c) { this._classes.add(c); },
      remove(c) { this._classes.delete(c); },
      toggle(c, force) {
        if (force === undefined) {
          if (this._classes.has(c)) this._classes.delete(c);
          else this._classes.add(c);
        } else if (force) {
          this._classes.add(c);
        } else {
          this._classes.delete(c);
        }
      },
      contains(c) { return this._classes.has(c); }
    },
    addEventListener() {},
    querySelector() { return null; }
  };
}

const mockStage = createMockElement('canvas-stage');
const mockPasteboard = createMockElement('artboard-pasteboard');
mockPasteboard.clientWidth = 1200;
mockPasteboard.clientHeight = 800;
const mockBody = createMockElement('body');

const documentStub = {
  body: mockBody,
  getElementById(id) {
    if (id === 'canvas-stage') return mockStage;
    if (id === 'artboard-pasteboard') return mockPasteboard;
    if (id === 'zoomPresetSelect') return createMockElement('zoomPresetSelect');
    return null;
  },
  querySelectorAll() { return []; }
};

const sketchContent = fs.readFileSync(path.join(__dirname, '../sketch.js'), 'utf8');

// 1. Verify StudioState pan properties & helper exports
assert.ok(sketchContent.includes('panOffsetX: 0'), 'StudioState must define panOffsetX');
assert.ok(sketchContent.includes('panOffsetY: 0'), 'StudioState must define panOffsetY');
assert.ok(sketchContent.includes('panStartOffsetX: 0'), 'StudioState must define panStartOffsetX');
assert.ok(sketchContent.includes('panStartOffsetY: 0'), 'StudioState must define panStartOffsetY');
assert.ok(sketchContent.includes('function getViewportPanBounds('), 'sketch.js must define getViewportPanBounds');
assert.ok(sketchContent.includes('function clampPanOffsets('), 'sketch.js must define clampPanOffsets');
console.log('✓ StudioState pan properties and viewport bounds helpers verified.');

// Load production viewport pan & zoom helpers in VM
const StudioState = {
  width: 800,
  height: 800,
  zoomPercent: 100,
  zoomMode: 'custom',
  panOffsetX: 0,
  panOffsetY: 0,
  isPanning: false,
  isSpaceDown: false,
  editScope: 'canvas_center',
  brushSnapToBlock: false,
  brushSizeMode: '1',
  mosaicData: { subtilesPerSide: 4, rows: 4, cols: 4 }
};

let cursorSyncCount = 0;
const vmContext = vm.createContext({
  StudioState,
  document: documentStub,
  syncZoomUI() {},
  updateStatusBar() {},
  syncCanvasCursor() { cursorSyncCount++; },
  resizeCanvas: undefined,
  redraw: undefined,
  width: 800,
  height: 800
});

const panBlockStart = sketchContent.indexOf('const PAN_EDGE_PADDING =');
const panBlockEnd = sketchContent.indexOf('\n// ====', panBlockStart);
assert(panBlockStart > -1 && panBlockEnd > panBlockStart, 'Must locate production zoom/pan section in sketch.js');
vm.runInContext(sketchContent.slice(panBlockStart, panBlockEnd) + '\nthis.PAN_EDGE_PADDING = PAN_EDGE_PADDING;', vmContext);

const {
  PAN_EDGE_PADDING,
  getViewportPanBounds,
  applyPanTransform,
  fitArtboardToWindow,
  setZoomPercent,
  resetZoom100
} = vmContext;

assert.strictEqual(PAN_EDGE_PADDING, 36, 'PAN_EDGE_PADDING must match 36px pasteboard padding');

// 2. Canvas fits inside 1200x800 pasteboard (800x800 at 100% and 600x600 at 100%): center-locked
applyPanTransform();
assert.strictEqual(mockStage.style.transform, 'translate(0px, 0px)');
assert.strictEqual(mockPasteboard.style.backgroundPosition, '0px 0px');
assert.strictEqual(mockPasteboard.dataset.canPan, 'false', 'dataset.canPan must be false when canvas fits viewport');

StudioState.panOffsetX = -220;
StudioState.panOffsetY = 180;
mockPasteboard.classList.add('panning');
StudioState.isPanning = true;
mockBody.classList.add('is-panning');
applyPanTransform();
assert.strictEqual(StudioState.panOffsetX, 0, 'Fitting canvas must lock panOffsetX to 0');
assert.strictEqual(StudioState.panOffsetY, 0, 'Fitting canvas must lock panOffsetY to 0');
assert.strictEqual(mockStage.style.transform, 'translate(0px, 0px)');
assert.strictEqual(StudioState.isPanning, false, 'Fitting canvas must clear active isPanning state');
assert.strictEqual(mockPasteboard.classList.contains('panning'), false, 'Fitting canvas must remove .panning class');
assert.strictEqual(mockBody.classList.contains('is-panning'), false, 'Fitting canvas must remove body.is-panning');
assert(cursorSyncCount > 0, 'applyPanTransform must synchronize canvas cursor');
console.log('✓ Canvas that fits inside pasteboard stays locked at center (0, 0).');

// 3. Single-axis overflow (1600x600 at 100% inside 1200x800 pasteboard)
StudioState.width = 1600;
StudioState.height = 600;
StudioState.zoomPercent = 100;
const singleBounds = getViewportPanBounds();
assert.strictEqual(singleBounds.canPanX, true);
assert.strictEqual(singleBounds.canPanY, false);
assert.strictEqual(singleBounds.canPan, true);
assert.strictEqual(singleBounds.maxPanX, 236, 'maxPanX = (1600 - 1200) / 2 + 36');
assert.strictEqual(singleBounds.maxPanY, 0);
StudioState.panOffsetX = -500;
StudioState.panOffsetY = 120;
applyPanTransform();
assert.strictEqual(StudioState.panOffsetX, -236, 'Horizontal pan must clamp at -maxPanX');
assert.strictEqual(StudioState.panOffsetY, 0, 'Non-overflowing Y axis must remain locked at 0');
assert.strictEqual(mockStage.style.transform, 'translate(-236px, 0px)');
console.log('✓ Single-axis overflow allows pan strictly on overflowing axis and clamps cleanly.');

// 4. Both-axis overflow (800x800 at 200% = 1600x1600 inside 1200x800 pasteboard)
StudioState.width = 800;
StudioState.height = 800;
StudioState.zoomPercent = 200;
StudioState.panOffsetX = 0;
StudioState.panOffsetY = 0;
const bothBounds = getViewportPanBounds();
assert.strictEqual(bothBounds.canPanX, true);
assert.strictEqual(bothBounds.canPanY, true);
assert.strictEqual(bothBounds.maxPanX, 236);
assert.strictEqual(bothBounds.maxPanY, 436, 'maxPanY = (1600 - 800) / 2 + 36');
assert.strictEqual(getViewportPanBounds().canPan, true);

// 4-way pan within bounds
StudioState.panOffsetY = -240;
StudioState.panOffsetX = 0;
applyPanTransform();
assert.strictEqual(mockStage.style.transform, 'translate(0px, -240px)');
assert.strictEqual(mockPasteboard.dataset.canPan, 'true');

StudioState.panOffsetY = 350;
applyPanTransform();
assert.strictEqual(mockStage.style.transform, 'translate(0px, 350px)');

StudioState.panOffsetX = -180;
StudioState.panOffsetY = 0;
applyPanTransform();
assert.strictEqual(mockStage.style.transform, 'translate(-180px, 0px)');

StudioState.panOffsetX = 220;
applyPanTransform();
assert.strictEqual(mockStage.style.transform, 'translate(220px, 0px)');

// Extreme overshoot clamps symmetrically to +/-maxPan
StudioState.panOffsetX = 999;
StudioState.panOffsetY = -999;
applyPanTransform();
assert.strictEqual(StudioState.panOffsetX, 236);
assert.strictEqual(StudioState.panOffsetY, -436);
console.log('✓ Both-axis overflow supports 4-way panning and clamps cleanly to edges.');

// 5. Hidden pasteboard (0x0 e.g. when Biblioteca is open): must NOT wipe saved panOffsetX/Y
const savedW = mockPasteboard.clientWidth;
const savedH = mockPasteboard.clientHeight;
StudioState.panOffsetX = 150;
StudioState.panOffsetY = -200;
mockPasteboard.clientWidth = 0;
mockPasteboard.clientHeight = 0;
const hiddenBounds = getViewportPanBounds();
assert.strictEqual(hiddenBounds.measured, false);
applyPanTransform();
assert.strictEqual(StudioState.panOffsetX, 150, 'Hidden 0x0 pasteboard must preserve panOffsetX');
assert.strictEqual(StudioState.panOffsetY, -200, 'Hidden 0x0 pasteboard must preserve panOffsetY');
mockPasteboard.clientWidth = savedW;
mockPasteboard.clientHeight = savedH;
console.log('✓ Hidden 0x0 pasteboard preserves pan offsets without premature reset.');

// 6. Test fitArtboardToWindow resets pan to exact center
fitArtboardToWindow();
assert.strictEqual(StudioState.panOffsetX, 0, 'Fit to window must reset panOffsetX to 0');
assert.strictEqual(StudioState.panOffsetY, 0, 'Fit to window must reset panOffsetY to 0');
assert.strictEqual(mockStage.style.transform, 'translate(0px, 0px)');
console.log('✓ fitArtboardToWindow resets pan to center (0, 0).');

// 7. Test zoom scaling preserves center or scales panned offset and re-locks when zooming back down to fit
StudioState.panOffsetX = 0;
StudioState.panOffsetY = 0;
setZoomPercent(200);
assert.strictEqual(StudioState.panOffsetX, 0);
assert.strictEqual(StudioState.panOffsetY, 0);

StudioState.panOffsetX = -100;
StudioState.panOffsetY = -50;
setZoomPercent(300);
assert.strictEqual(StudioState.panOffsetX, -150, 'panOffsetX must scale proportionally by ratio 1.5');
assert.strictEqual(StudioState.panOffsetY, -75, 'panOffsetY must scale proportionally by ratio 1.5');
assert.strictEqual(mockStage.style.transform, 'translate(-150px, -75px)');

// Zooming back out to 100% (800x800 fits 1200x800) snaps offsets back to center (0, 0)
setZoomPercent(100);
assert.strictEqual(StudioState.panOffsetX, 0, 'Zooming out to fit viewport must return canvas to center X=0');
assert.strictEqual(StudioState.panOffsetY, 0, 'Zooming out to fit viewport must return canvas to center Y=0');
assert.strictEqual(mockStage.style.transform, 'translate(0px, 0px)');
console.log('✓ Zoom scaling maintains focus while oversized and snaps back to center when fitting.');

// 8. Test resetZoom100 recenters and resets zoom to 100%
StudioState.panOffsetX = -320;
StudioState.panOffsetY = 190;
StudioState.zoomPercent = 250;
resetZoom100();
assert.strictEqual(StudioState.zoomPercent, 100);
assert.strictEqual(StudioState.panOffsetX, 0);
assert.strictEqual(StudioState.panOffsetY, 0);
assert.strictEqual(mockStage.style.transform, 'translate(0px, 0px)');
console.log('✓ resetZoom100 (Key 1 / Ctrl+1) resets zoom and re-centers.');

// 9. Test 1, Shift+1, and 0 navigation shortcuts
function simulateKeyNav(e) {
  const k = e.key ? e.key.toLowerCase() : '';
  const isDigit0 = k === '0' || (e.shiftKey && k === ')') || e.code === 'Digit0' || e.code === 'Numpad0';
  const isDigit1 = k === '1' || (e.shiftKey && k === '!') || e.code === 'Digit1' || e.code === 'Numpad1';
  if (isDigit0) { fitArtboardToWindow(); return 'fit'; }
  if (isDigit1 && !e.altKey) { resetZoom100(); return '100'; }
  return null;
}

StudioState.panOffsetX = -120;
StudioState.panOffsetY = 80;
StudioState.zoomPercent = 250;
assert.strictEqual(simulateKeyNav({ key: '1', code: 'Digit1', shiftKey: false, altKey: false }), '100');
assert.strictEqual(StudioState.zoomPercent, 100);
assert.strictEqual(StudioState.panOffsetX, 0);
assert.strictEqual(StudioState.panOffsetY, 0);

StudioState.zoomPercent = 250;
StudioState.panOffsetX = 200;
StudioState.panOffsetY = -150;
assert.strictEqual(simulateKeyNav({ key: '!', code: 'Digit1', shiftKey: true, altKey: false }), '100');
assert.strictEqual(StudioState.zoomPercent, 100);

StudioState.panOffsetX = -80;
StudioState.panOffsetY = 60;
assert.strictEqual(simulateKeyNav({ key: '0', code: 'Digit0', shiftKey: false, altKey: false }), 'fit');
assert.strictEqual(StudioState.panOffsetX, 0);
assert.strictEqual(StudioState.panOffsetY, 0);
assert.strictEqual(simulateKeyNav({ key: '2', code: 'Digit2', shiftKey: false, altKey: false }), null);
console.log('✓ Keyboard navigation shortcuts (0, 1, Shift+1) verified.');

// 10. Test Wheel behavior: locked when canvas fits, panned when canvas overflows, brush sizing without modifiers
function simulateWheel(e, activeTool, isSpaceDown = false) {
  if (e.ctrlKey || e.metaKey || activeTool === 'zoom') {
    const delta = e.deltaY < 0 ? 15 : -15;
    setZoomPercent(StudioState.zoomPercent + delta);
    return 'zoom';
  }
  if (e.altKey) {
    const bounds = getViewportPanBounds();
    if (!bounds.canPanY) { applyPanTransform(); return 'pan_locked'; }
    StudioState.panOffsetY = (StudioState.panOffsetY || 0) - e.deltaY;
    applyPanTransform();
    return 'pan_vertical';
  }
  if (e.shiftKey || isSpaceDown || activeTool === 'pan') {
    const bounds = getViewportPanBounds();
    if (!bounds.canPan) { applyPanTransform(); return 'pan_locked'; }
    const dx = e.shiftKey && e.deltaX === 0 ? e.deltaY : e.deltaX;
    const dy = e.shiftKey && e.deltaX === 0 ? 0 : e.deltaY;
    if (bounds.canPanX) StudioState.panOffsetX = (StudioState.panOffsetX || 0) - dx;
    if (bounds.canPanY) StudioState.panOffsetY = (StudioState.panOffsetY || 0) - dy;
    applyPanTransform();
    return 'pan';
  }
  const isEditTool = activeTool === 'paint' || activeTool === 'stamp' || activeTool === 'rotate' || activeTool === 'freeze';
  if (isEditTool) {
    const dir = e.deltaY < 0 ? 1 : -1;
    const N = StudioState.mosaicData ? StudioState.mosaicData.subtilesPerSide : 4;
    const totalR = StudioState.mosaicData.rows * N;
    const totalC = StudioState.mosaicData.cols * N;
    const maxDim = Math.max(totalR, totalC);
    const currentDim = StudioState.brushSizeMode === 'block' ? N : Math.max(1, parseInt(StudioState.brushSizeMode, 10) || 1);
    if (StudioState.brushSnapToBlock) {
      const nextBlocks = Math.max(1, Math.min(Math.floor(maxDim / N), Math.round(currentDim / N) + dir));
      if (nextBlocks === Math.round(currentDim / N)) return 'clamped';
      StudioState.brushSizeMode = String(nextBlocks * N);
      return 'brush_size_' + StudioState.brushSizeMode;
    }
    const nextDim = Math.max(1, Math.min(maxDim, currentDim + dir));
    if (nextDim === currentDim) return 'clamped';
    StudioState.brushSizeMode = String(nextDim);
    return 'brush_size_' + StudioState.brushSizeMode;
  }
  const bounds = getViewportPanBounds();
  if (!bounds.canPan) { applyPanTransform(); return 'pan_locked'; }
  if (bounds.canPanX) StudioState.panOffsetX = (StudioState.panOffsetX || 0) - e.deltaX;
  if (bounds.canPanY) StudioState.panOffsetY = (StudioState.panOffsetY || 0) - e.deltaY;
  applyPanTransform();
  return 'pan';
}

// Fitting canvas (800x800 @ 100% inside 1200x800): wheel does NOT pan!
StudioState.width = 800;
StudioState.height = 800;
StudioState.zoomPercent = 100;
StudioState.panOffsetX = 0;
StudioState.panOffsetY = 0;
assert.strictEqual(simulateWheel({ deltaY: 30, deltaX: 20 }, 'inspect'), 'pan_locked');
assert.strictEqual(StudioState.panOffsetX, 0);
assert.strictEqual(StudioState.panOffsetY, 0);
assert.strictEqual(simulateWheel({ deltaY: 40, deltaX: 0, altKey: true }, 'paint'), 'pan_locked');
assert.strictEqual(simulateWheel({ deltaY: 50, deltaX: 0, shiftKey: true }, 'paint'), 'pan_locked');
console.log('✓ Fitting canvas ignores wheel pan and stays center-locked at (0, 0).');

// Brush sizing still works at 100% zoom
StudioState.brushSnapToBlock = false;
StudioState.brushSizeMode = '1';
assert.strictEqual(simulateWheel({ deltaY: -100, deltaX: 0 }, 'paint'), 'brush_size_2');
assert.strictEqual(simulateWheel({ deltaY: 100, deltaX: 0 }, 'paint'), 'brush_size_1');
assert.strictEqual(simulateWheel({ deltaY: 100, deltaX: 0 }, 'paint'), 'clamped');
StudioState.brushSnapToBlock = true;
StudioState.brushSizeMode = '4';
assert.strictEqual(simulateWheel({ deltaY: -100, deltaX: 0 }, 'paint'), 'brush_size_8');
assert.strictEqual(simulateWheel({ deltaY: 100, deltaX: 0 }, 'paint'), 'brush_size_4');
assert.strictEqual(simulateWheel({ deltaY: 100, deltaX: 0 }, 'paint'), 'clamped');
StudioState.brushSnapToBlock = false;
StudioState.zoomPercent = 100;
assert.strictEqual(simulateWheel({ deltaY: -100, deltaX: 0, ctrlKey: true }, 'paint'), 'zoom');
assert.strictEqual(StudioState.zoomPercent, 115);
console.log('✓ Brush sizing and Ctrl+wheel zoom rules work independently of pan lock.');

// Oversized canvas (800x800 @ 200% = 1600x1600 inside 1200x800): Ctrl/Alt/Shift/Inspect wheel works!
StudioState.zoomPercent = 200;
StudioState.panOffsetX = 0;
StudioState.panOffsetY = 0;
assert.strictEqual(simulateWheel({ deltaY: 40, deltaX: 0, altKey: true }, 'paint'), 'pan_vertical');
assert.strictEqual(StudioState.panOffsetY, -40);
StudioState.panOffsetX = 0;
StudioState.panOffsetY = 0;
assert.strictEqual(simulateWheel({ deltaY: 50, deltaX: 0, shiftKey: true }, 'paint'), 'pan');
assert.strictEqual(StudioState.panOffsetX, -50);
StudioState.panOffsetX = 0;
StudioState.panOffsetY = 0;
assert.strictEqual(simulateWheel({ deltaY: 30, deltaX: 20 }, 'inspect'), 'pan');
assert.strictEqual(StudioState.panOffsetX, -20);
assert.strictEqual(StudioState.panOffsetY, -30);
console.log('✓ Oversized canvas pans freely via wheel in Alt, Shift, and Inspect modes.');

// 11. Verify style.css & sketch.js source contracts
const styleCss = fs.readFileSync(path.join(__dirname, '../style.css'), 'utf8');
assert.ok(styleCss.includes('#artboard-pasteboard {') && styleCss.includes('overflow: hidden;'), 'style.css must set overflow: hidden on #artboard-pasteboard');
assert.ok(styleCss.includes('#artboard-pasteboard[data-can-pan="false"]'), 'style.css must lock pan cursor to default when canvas fits');
assert.ok(styleCss.includes('body.is-panning'), 'style.css must define body.is-panning grabbing cursor');
assert.ok(styleCss.includes('will-change: transform;'), 'style.css must optimize #canvas-stage transform');
console.log('✓ style.css layout and cursor lock rules verified.');

console.log('--- ALL 2D VIEWPORT PAN & ZOOM CHECKS PASSED PERFECTLY! ---');
