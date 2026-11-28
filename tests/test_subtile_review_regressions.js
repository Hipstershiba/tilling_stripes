const assert = require('assert');
global.window = {};
const ve = require('../core/vector_editor.js');
ve.resetTransientForFamilySwitch('A');
ve.state.selectedShapeIds = ['s1'];
ve.state.selectedNodes = [{shapeId: 's1', nodeIndex: 0}];
ve.state.workingFamilyId = null;
ve.state.dragOp = {type: 'move'};
ve.state.penSession = {nodes: []};
ve.resetTransientForFamilySwitch('B');
assert.deepStrictEqual(ve.state.selectedShapeIds, []);
assert.deepStrictEqual(ve.state.selectedNodes, []);
assert.strictEqual(ve.state.dragOp, null);
assert.strictEqual(ve.state.penSession, null);
assert.strictEqual(ve.state.currentFamilyId, 'B');
ve.state.selectedShapeIds = ['s1'];
ve.resetTransientForFamilySwitch('B');
assert.deepStrictEqual(ve.state.selectedShapeIds, ['s1']);
const studio = require('../core/subtile_studio_ui.js');
const hostState = {studioMode: 'mosaic', activeTool: 'rotate', paddingRatio: 0.05};
studio.init({studioState: hostState, setActiveTool: tool => {hostState.activeTool = tool;}});
studio.openTilesStudio('elbow-ribbon');
assert.strictEqual(hostState.activeTool, 'inspect');
hostState.activeTool = 'pan';
studio.setVectorTool('select');
assert.strictEqual(hostState.activeTool, 'inspect');
hostState.activeTool = 'zoom';
studio.setVectorTool('rect');
assert.strictEqual(hostState.activeTool, 'inspect');
studio.setInspectorPanel('layers');
studio.setVectorTool('select');
assert.strictEqual(studio.state.inspectorPanel, 'layers', 'Selection preserves the layer workflow');
studio.setVectorTool('curve');
assert.strictEqual(studio.state.inspectorPanel, 'properties', 'Drawing tools reveal contextual options');
studio.closeTilesStudio();
assert.strictEqual(hostState.activeTool, 'rotate');
// A global mouseup over inspector controls must not rebuild/detach them before click.
hostState.studioMode = 'tiles';
ve.state.dragOp = null;
global.document = { getElementById() { throw new Error('Inspector must not rerender without a canvas gesture'); } };
assert.strictEqual(studio.handleViewportMouseUp(0, 0, {}, hostState), false);
delete global.document;
hostState.studioMode = 'mosaic';
// Inspector tabs preserve selection; Library navigation leaves the chosen editing tab intact.
const inspectorTabs = ['properties', 'layers', 'variants'].map(panel => ({
  dataset: {tilePanel: panel}, attrs: {}, setAttribute(k, v) {this.attrs[k] = v;}, focus() {this.focused = true;}
}));
const inspectorElements = {'dock-workspace-tiles': {dataset: {}, querySelectorAll: () => inspectorTabs}};
for (const id of ['panel-tile-layers', 'panel-tile-shape-props', 'panel-tile-d4-live']) inspectorElements[id] = {setAttribute() {}, removeAttribute() {}, classList: {remove(){}, add(){}}, querySelector: () => null};
global.document = {getElementById: id => inspectorElements[id]};
let libraryOpened = 0;
global.window.WorkspaceNavigation = {openLibrary() { libraryOpened++; }};
ve.state.selectedShapeIds = ['first', 'second'];
studio.setInspectorPanel('layers', true);
assert.strictEqual(inspectorElements['panel-tile-layers'].hidden, false);
// In stacked layout, panels remain unhidden\nassert.strictEqual(inspectorElements['panel-tile-layers'].hidden, false);
assert.strictEqual(inspectorTabs[1].attrs['aria-selected'], 'true');
assert.strictEqual(inspectorTabs[1].tabIndex, -1);
assert.strictEqual(inspectorTabs[0].tabIndex, -1);
assert.strictEqual(inspectorElements['dock-workspace-tiles'].dataset.inspectorPanel, 'layers');
assert.strictEqual(inspectorElements['dock-workspace-tiles'].dataset.inspectorLayout, 'stacked');
assert.deepStrictEqual(ve.state.selectedShapeIds, ['first', 'second']);
delete global.window.WorkspaceNavigation;
delete global.document;

// --- Regression: Editable family with 0 selected shapes must not throw presetBlock ReferenceError ---
(() => {
  require('../core/d4_symmetry.js');
  require('../core/vector_renderer.js');
  require('../core/d4_detect.js');
  require('../core/tile_library.js');
  require('../core/library_compiler.js');
  const LibraryStore = require('../core/library_store.js');
  require('../core/tile_registry.js');
  require('../core/vector_boolean.js');
  LibraryStore.resetToDefaults();
  const emptyCustom = LibraryStore.createFamily({
    name: 'Peça Teste Sem Seleção',
    shapes: [{ id: 'shape-rect-1', type: 'rect', x: 0.2, y: 0.2, w: 0.6, h: 0.6, fill: true }]
  });

  const parseAttrs = (raw) => {
    const attrs = {};
    for (const m of raw.matchAll(/([a-zA-Z0-9_-]+)(?:="([^"]*)")?/g)) {
      attrs[m[1]] = m[2] === undefined ? '' : m[2];
    }
    return attrs;
  };
  const VOID_TAGS = new Set(['input', 'img', 'br', 'hr']);
  class MockEl {
    constructor(tag = 'div', id = '') {
      this.tagName = tag.toUpperCase();
      this.id = id;
      this.attrs = {};
      this.dataset = {};
      this.children = [];
      this.parentElement = null;
      this.listeners = {};
      this._text = '';
      this._rawHtml = '';
      this._classes = new Set();
      const self = this;
      this.classList = {
        add(...names) { names.filter(Boolean).forEach((n) => self._classes.add(n)); },
        remove(...names) { names.filter(Boolean).forEach((n) => self._classes.delete(n)); },
        contains(n) { return self._classes.has(n); },
        toggle(n, on) {
          const next = on === undefined ? !self._classes.has(n) : Boolean(on);
          if (next) self._classes.add(n); else self._classes.delete(n);
          return next;
        }
      };
    }
    set className(val) {
      this._classes = new Set(String(val || '').split(/\s+/).filter(Boolean));
    }
    get className() { return [...this._classes].join(' '); }
    setAttribute(k, v) { this.attrs[k] = String(v); }
    getAttribute(k) { return this.attrs[k] ?? null; }
    hasAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k); }
    removeAttribute(k) { delete this.attrs[k]; }
    focus() { document.activeElement = this; }
    contains(node) { for (let c = node; c; c = c.parentElement) if (c === this) return true; return false; }
    addEventListener(type, fn) { this.listeners[type] = fn; }
    appendChild(child) {
      if (child.parentElement && child.parentElement !== this) {
        child.parentElement.children = child.parentElement.children.filter((c) => c !== child);
      }
      child.parentElement = this;
      this.children.push(child);
      return child;
    }
    append(...nodes) {
      for (const n of nodes) this.appendChild(n);
    }
    replaceChildren(...nodes) {
      for (const prev of this.children) prev.parentElement = null;
      this.children = [];
      for (const n of nodes) this.appendChild(n);
    }
    set textContent(v) { this._text = String(v); this.children = []; this._rawHtml = ''; }
    get textContent() {
      return this._text || this.children.map((c) => c.textContent).join('');
    }
    get innerHTML() { return this._rawHtml; }
    set innerHTML(html) {
      this._rawHtml = String(html || '');
      this._text = '';
      this.children = [];
      const svgs = [];
      const cleaned = this._rawHtml.replace(/<svg[\s\S]*?<\/svg>/gi, (svg) => {
        svgs.push(svg);
        return `%%SVG_${svgs.length - 1}%%`;
      });
      const restoreSvgs = (s) => s.replace(/%%SVG_(\d+)%%/g, (_, idx) => svgs[Number(idx)] || '');
      const stack = [this];
      let pos = 0;
      const tagRe = /<\/?([a-zA-Z0-9]+)([^>]*)>/g;
      let m;
      while ((m = tagRe.exec(cleaned))) {
        const chunk = cleaned.slice(pos, m.index).trim();
        if (chunk && stack[stack.length - 1] !== this) {
          const top = stack[stack.length - 1];
          top._rawHtml += restoreSvgs(chunk);
          const textOnly = chunk.replace(/%%SVG_\d+%%/g, '').trim();
          if (textOnly) top._text += textOnly;
        }
        pos = tagRe.lastIndex;
        const isClose = m[0].startsWith('</');
        const tag = m[1].toLowerCase();
        if (isClose) {
          if (stack.length > 1) stack.pop();
          continue;
        }
        const attrs = parseAttrs(m[2]);
        const el = new MockEl(tag, attrs.id || '');
        if (attrs.class) el.className = attrs.class;
        for (const [k, v] of Object.entries(attrs)) {
          if (k === 'id' || k === 'class') continue;
          el.attrs[k] = v;
          if (k.startsWith('data-')) {
            const camel = k.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
            el.dataset[camel] = v;
          }
        }
        stack[stack.length - 1].appendChild(el);
        if (!VOID_TAGS.has(tag) && !m[2].trim().endsWith('/')) stack.push(el);
      }
    }
    _descendants() {
      const out = [];
      for (const c of this.children) { out.push(c, ...c._descendants()); }
      return out;
    }
    _matches(part) {
      const p = part.trim();
      if (!p) return false;
      const chunks = p.split(/\s+/);
      if (chunks.length > 1) {
        return this._matches(chunks[chunks.length - 1]);
      }
      if (p.startsWith('#')) return this.id === p.slice(1);
      if (p.startsWith('.')) return this.classList.contains(p.slice(1));
      if (p === '[data-bool-op]') return this.dataset.boolOp !== undefined;
      if (p === '[data-align]') return this.dataset.align !== undefined;
      if (p === '[data-distrib]') return this.dataset.distrib !== undefined;
      if (p === '[data-sel-d4]') return this.dataset.selD4 !== undefined;
      if (p === '[data-sprop]') return this.dataset.sprop !== undefined;
      if (p === '[data-sint]') return this.dataset.sint !== undefined;
      if (p === '[data-sdeg]') return this.dataset.sdeg !== undefined;
      if (p === '[data-sstr]') return this.dataset.sstr !== undefined;
      if (p === 'label') return this.tagName === 'LABEL';
      if (p === 'button') return this.tagName === 'BUTTON';
      if (p === 'input' || p === 'select' || p === 'textarea') return this.tagName === p.toUpperCase();
      return false;
    }
    querySelectorAll(selector) {
      const list = [];
      const parts = selector.split(',').map((s) => s.trim());
      for (const d of this._descendants()) {
        if (parts.some((part) => {
          const tokens = part.split(/\s+/);
          if (tokens.length === 2 && tokens[0].startsWith('#')) {
            return d._matches(tokens[1]) && (this.id === tokens[0].slice(1) || d.parentElement?.id === tokens[0].slice(1));
          }
          return d._matches(part);
        })) list.push(d);
      }
      return list;
    }
    querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
  }

  const domIds = [
    'vecPropsContainer', 'vecSelectionBadge', 'vecToolContextLabel', 'topPieceTransform',
    'tilePathfinderContainer', 'tilePathfinderSection', 'tileSelectionSummary',
    'btnTileSelectAll', 'btnTileDeselect', 'dock-workspace-tiles',
    'tileLayersListContainer', 'tileLayersCountBadge', 'btnLayerBringFront', 'btnLayerSendBack',
    'tileDockNameInput', 'btnTileDockRename', 'tileDockIdBadge',
    'btnTileDockNew', 'btnTileDockSave', 'btnTileDockDuplicate'
  ];
  const domNodes = Object.fromEntries(domIds.map((id) => [id, new MockEl('div', id)]));
  const saveIconSpan = new MockEl('span');
  saveIconSpan.className = 'dock-piece-save-icon';
  const saveLabelSpan = new MockEl('span');
  saveLabelSpan.className = 'dock-piece-save-label';
  domNodes.btnTileDockSave.append(saveIconSpan, saveLabelSpan);
  const bodyEl = new MockEl('body', 'body');
  global.document = {
    body: bodyEl,
    activeElement: null,
    createElement: (tag) => new MockEl(tag),
    getElementById: (id) => domNodes[id] || null,
    querySelector: (sel) => {
      if (sel.includes('#vecPropsContainer .vec-selection-actions')) return domNodes.vecPropsContainer.querySelector('.vec-selection-actions');
      return null;
    },
    querySelectorAll: (sel) => {
      const out = [];
      for (const part of sel.split(',').map((s) => s.trim())) {
        const tokens = part.split(/\s+/);
        if (tokens.length === 2 && tokens[0].startsWith('#')) {
          const root = domNodes[tokens[0].slice(1)];
          if (root) out.push(...root.querySelectorAll(tokens[1]));
        }
      }
      return out;
    }
  };

  // Seed layers list with stale content from a previous built-in tile to prove renderLayersPanel updates after renderShapePropsPanel.
  domNodes.tileLayersListContainer.textContent = 'Arco Anelar 90°';
  ve.state.selectedShapeIds = [];
  ve.state.selectedNodes = [];
  studio.openTilesStudio(emptyCustom.family.id);

  assert.strictEqual(domNodes.vecPropsContainer.querySelector('.vec-selection-actions'), null,
    'Empty-selection align/transform actions must be moved to #topPieceTransform, never left unstyled inside #vecPropsContainer');
  assert.ok(domNodes.topPieceTransform.querySelector('.vec-selection-actions'),
    '#topPieceTransform must receive .vec-selection-actions when 0 shapes are selected');
  const movedButtons = domNodes.topPieceTransform.querySelectorAll('button');
  assert.ok(movedButtons.length >= 15, 'Moved selection & pathfinder buttons must be present in #topPieceTransform');
  assert.ok(movedButtons.every((b) => b.innerHTML.includes('<svg')),
    'All selection/pathfinder buttons must render vector <svg> icons when 0 shapes are selected');
  assert.ok(movedButtons.filter((b) => !b.dataset.align).every((b) => b.classList.contains('icon-only')),
    'All distribute/D4/transform/pathfinder buttons must be converted to .icon-only by iconizePropertyActions');
  assert.strictEqual(domNodes.tileLayersCountBadge.textContent, '1 forma',
    'renderLayersPanel must run after renderShapePropsPanel and update layer count for custom tile');
  assert.ok(!domNodes.tileLayersListContainer.textContent.includes('Arco Anelar'),
    'Stale layers from previously inspected built-in tile must be cleared');

  // Inline rename, dirty tracking & Save/Apply from Peças header
  const renamed = studio.renameActiveFamily('Peça Renomeada');
  assert.strictEqual(renamed.changed, true);
  assert.strictEqual(LibraryStore.getFamilyById(emptyCustom.family.id).name, 'Peça Renomeada');
  assert.ok(studio.state.dirtyFamilyIds.has(emptyCustom.family.id), 'Renaming a custom piece marks it dirty');
  assert.ok(domNodes.btnTileDockSave.classList.contains('accent'), 'Save button highlights accent while dirty');

  domNodes.tileDockNameInput.value = 'Peça Salva via Dock';
  assert.strictEqual(studio.saveActivePiece(), true);
  assert.strictEqual(LibraryStore.getFamilyById(emptyCustom.family.id).name, 'Peça Salva via Dock');
  assert.strictEqual(studio.state.dirtyFamilyIds.has(emptyCustom.family.id), false, 'Saving clears dirty state');
  assert.ok(domNodes.btnTileDockSave.classList.contains('is-saved'), 'Save button switches to saved state');
  assert.strictEqual(saveLabelSpan.textContent, 'Salvo');

  ve.state.selectedShapeIds = ['shape-rect-1'];
  studio.refresh();
  const props = domNodes.vecPropsContainer;
  const stroke = props.querySelector('#vecPropStrokeChk');
  stroke.checked = true;
  document.activeElement = stroke;
  stroke.listeners.change({ target: stroke });
  const cap = props.querySelector('#vecPropStrokeCap');
  const width = props.querySelector('#vecPropStrokeW');
  assert.strictEqual(width.hasAttribute('disabled'), false, 'Turning on the stroke enables width immediately');
  document.activeElement = cap;
  cap.value = 'square';
  cap.listeners.change({ target: cap });
  document.activeElement = width;
  width.value = '12.5';
  width.listeners.change({ target: width });
  const strokedShape = LibraryStore.getFamilyById(emptyCustom.family.id).shapes[0];
  assert.strictEqual(strokedShape.strokeCap, 'square', 'Changing width preserves the cap after a focused edit');
  assert.strictEqual(strokedShape.strokeWeight, 0.125);
  assert.strictEqual(props.querySelector('#vecPropStrokeW'), width, 'Editing a stroke keeps the focused input');
  assert.strictEqual(ve.state.toolDefaults.lineCap, 'square');
  assert.strictEqual(ve.state.toolDefaults.lineWeight, 0.125);
  document.activeElement = null;

  studio.selectFamily('elbow-ribbon');
  assert.strictEqual(studio.renameActiveFamily('Hack').changed, false, 'Built-in protected piece cannot be renamed');
  assert.strictEqual(studio.saveActivePiece(), false, 'Built-in protected piece cannot be saved directly');
  assert.strictEqual(domNodes.btnTileDockSave.disabled, true);
  assert.notStrictEqual(LibraryStore.getFamilyById('elbow-ribbon').name, 'Hack');

  studio.closeTilesStudio();
  delete global.document;
  LibraryStore.resetToDefaults();
})();

// --- Subtile Studio Navigation & Snap Invariants ---
// 1. Snapping on binary grid (div 4) does NOT attract to 1/6 ports unless explicitly asked
const snapBinaryNoPorts = ve.snapPoint(0.17, 0, { gridDiv: 4, snapPorts: false });
assert.strictEqual(snapBinaryNoPorts.u, 0.17, 'Point 0.17 must not snap to 1/6 when snapPorts is false');
const snapBinaryDiv = ve.snapPoint(0.24, 0, { gridDiv: 4, snapPorts: false });
assert.strictEqual(snapBinaryDiv.u, 0.25, 'Point 0.24 must snap to 1/4 grid line');

// 2. Default snap with div 4 excludes ports, while div 6 includes ports
const snapDefaultDiv4 = ve.snapPoint(0.17, 0, { gridDiv: 4 });
assert.strictEqual(snapDefaultDiv4.u, 0.17, 'Default snap with div 4 must not inject 1/6 port targets');
const snapDefaultDiv6 = ve.snapPoint(0.17, 0, { gridDiv: 6 });
assert.strictEqual(snapDefaultDiv6.u, 0.166667, 'Default snap with div 6 must snap to 1/6');

// 3. Navigation State sync: Pan and Zoom buttons
const navElements = {
  btnTileViewPan: { classList: new Set(), attrs: {}, setAttribute(k, v) { this.attrs[k] = v; } },
  btnTileViewZoom: { classList: new Set(), attrs: {}, setAttribute(k, v) { this.attrs[k] = v; } }
};
navElements.btnTileViewPan.classList.toggle = function(cls, on) { on ? this.add(cls) : this.delete(cls); };
navElements.btnTileViewZoom.classList.toggle = function(cls, on) { on ? this.add(cls) : this.delete(cls); };
global.document = { getElementById: id => navElements[id] || null, querySelectorAll: () => [] };

hostState.activeTool = 'pan';
studio.syncNavigationState();
assert.strictEqual(navElements.btnTileViewPan.attrs['aria-pressed'], 'true');
assert.strictEqual(navElements.btnTileViewZoom.attrs['aria-pressed'], 'false');

hostState.activeTool = 'zoom';
studio.syncNavigationState();
assert.strictEqual(navElements.btnTileViewPan.attrs['aria-pressed'], 'false');
assert.strictEqual(navElements.btnTileViewZoom.attrs['aria-pressed'], 'true');
delete global.document;

const fs = require('fs');
const htmlSource = fs.readFileSync(require.resolve('../index.html'), 'utf8');
assert(htmlSource.includes('id="btnTileViewPan"'), 'btnTileViewPan must exist in index.html');
assert(htmlSource.includes('id="btnTileViewZoom"'), 'btnTileViewZoom must exist in index.html');
assert(!htmlSource.includes('id="btnTileViewReset"'), 'btnTileViewReset must be removed as redundant');
assert(!htmlSource.includes('sidebar-section-title">Navegação</div>'), 'Navigation must stay in Ferramentas in both environments');
const toolGridStart = htmlSource.indexOf('id="vecToolsGrid"');
const toolGrid = htmlSource.slice(toolGridStart, htmlSource.indexOf('</div>', toolGridStart));
assert(toolGrid.includes('id="btnTileViewPan"') && toolGrid.includes('id="btnTileViewZoom"'),
  'Hand and Zoom must belong to the main tile tools grid');
assert(toolGrid.indexOf('id="btnTileViewPan"') > toolGrid.indexOf('id="vecToolCurve"'),
  'Navigation must follow drawing tools');
assert(/id="btnTileViewPan"[^>]*class="[^"]*tool-navigation-start/.test(toolGrid),
  'Hand must start the last navigation row so Hand and Zoom remain paired');
assert.strictEqual((htmlSource.match(/sidebar-section-title">Guias<\/div>/g) || []).length, 2,
  'Both toolbars must use the same short Guias heading');

const sketchSrc = fs.readFileSync(require.resolve('../sketch.js'), 'utf8');
assert(sketchSrc.includes("if (StudioState.studioMode === 'tiles')"), 'sketch.js must check tiles mode in wheel listener');
assert(sketchSrc.includes("setZoomPercent(StudioState.zoomPercent + delta)"), 'sketch.js must zoom on wheel in tiles mode');
assert(sketchSrc.includes("window.SubtileStudioUI?.syncNavigationState?.()"), 'sketch.js must sync navigation state');

const ui = fs.readFileSync(require.resolve('../core/subtile_studio_ui.js'), 'utf8');
const deleteFamilyFlow = ui.slice(ui.indexOf('  function handleDeleteFamily('), ui.indexOf('  function handleResetLibraryDefaults('));
assert(!deleteFamilyFlow.includes('backupLibrary()'), 'Deleting a family must not force a backup download or clear all vector histories');
assert(deleteFamilyFlow.includes('store.deleteFamily(familyId)'), 'Deletion must still use the store sanitization flow');
assert(!/[\u{1F441}\u{1F512}\u{1F513}]/u.test(ui));
assert(ui.includes('previousMosaicTool'));
assert(ui.includes("if (isTilesMode()) hostCtx.setActiveTool?.('inspect')"));
assert(/customOptions\.paddingRatio\s*:\s*0/.test(ui));
const sp = require('../core/state_persistence.js');
assert.strictEqual(sp.STORAGE_KEY_STUDIO_STATE, 'tiling_stripes_studio_v3_state');
assert.strictEqual(sp.IDB_DATABASE_NAME, 'TilingStripesDB_v1');
assert.strictEqual(sp.IDB_STORE_NAME, 'studio_state');
sp.resolveBootState({getItem: key => key === 'tiling_stripes_studio_state_v2' ? JSON.stringify({version: 3, timestamp: 10}) : null})
.then(result => {assert.strictEqual(result.payload.timestamp, 10); console.log('Subtile review regressions PASSED');})
.catch(err => {console.error(err); process.exitCode = 1;});
