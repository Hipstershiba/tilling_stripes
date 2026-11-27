// Guard unresolved CSS roles and measurable contrast regressions in the UI palette.
const assert = require('assert');
const fs = require('fs');
const css = fs.readFileSync(require.resolve('../style.css'), 'utf8');
const definitions = new Map([...css.matchAll(/(--[\w-]+)\s*:\s*([^;{}]+);/g)].map(m => [m[1], m[2].trim()]));
const inlineSources = ['../index.html', '../sketch.js', '../core/subtile_studio_ui.js']
  .map(file => fs.readFileSync(require.resolve(file), 'utf8')).join('\n');
for (const [, token] of (css + inlineSources).matchAll(/var\((--[\w-]+)/g)) {
  assert(definitions.has(token), `Undefined CSS token ${token}`);
}
function resolve(token, seen = new Set()) {
  assert(!seen.has(token), `Cyclic token ${token}`); seen.add(token);
  const value = definitions.get(token);
  const alias = /^var\((--[\w-]+)\)$/.exec(value);
  return alias ? resolve(alias[1], seen) : value;
}
function luminance(hex) {
  const rgb = hex.replace('#', '').match(/../g).map(v => parseInt(v, 16) / 255)
    .map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
  return rgb.reduce((sum, value, i) => sum + value * [.2126, .7152, .0722][i], 0);
}
function contrast(a, b) {
  const x = luminance(resolve(a)), y = luminance(resolve(b));
  return (Math.max(x, y) + .05) / (Math.min(x, y) + .05);
}
const backgrounds = ['--bg-panel', '--bg-panel-header', '--bg-control', '--bg-control-hover', '--bg-selected'];
for (const bg of backgrounds) {
  for (const text of ['--text-primary', '--text-secondary', '--text-muted'])
    assert(contrast(text, bg) >= 4.5, `${text} on ${bg}: ${contrast(text, bg).toFixed(2)} < 4.5`);
  for (const indicator of ['--border-focus', '--border-control'])
    assert(contrast(indicator, bg) >= 3, `${indicator} on ${bg}: ${contrast(indicator, bg).toFixed(2)} < 3`);
}
for (const [text, bg] of [['--accent-amber', '--bg-warning'], ['--color-error', '--bg-error'], ['--text-primary', '--bg-primary']])
  assert(contrast(text, bg) >= 4.5, `${text} on ${bg} must remain readable`);
assert(parseFloat(resolve('--control-h')) >= 30);
assert(parseFloat(resolve('--action-size')) >= 28);
assert(parseFloat(resolve('--font-ui')) >= 12);
const format = require('../core/ui_format.js');
for (const name of ['alignLeft', 'alignCenterX', 'alignRight', 'alignTop', 'alignCenterY', 'alignBottom', 'copy', 'edit', 'trash', 'undo', 'redo']) {
  const markup = format.icon(name);
  assert(markup.includes('viewBox="0 0 24 24"') && markup.includes('stroke-width="1.75"'));
  assert(markup.includes('aria-hidden="true"') && markup.includes('focusable="false"'));
}
assert.equal(format.icon('<script>'), '', 'Unknown icon names cannot inject markup');
console.log('✓ CSS tokens resolve; text ≥4.5:1 and essential control/focus indicators ≥3:1 across semantic surfaces.');
console.log('✓ Shared type/target scale and command SVG safety verified.');

// Production tooltip handlers keep the whole instruction and restore ARIA hints.
const vm = require('vm');
const source = fs.readFileSync(require.resolve('../ui_info.js'), 'utf8');
const expectedTitle = 'Pincel (B) • Alt+arraste captura; Shift inverte o encaixe.';
const attributes = {title: expectedTitle, 'aria-describedby': 'existingHint'};
const trigger = {dataset: {}, getAttribute: key => attributes[key] || null,
  setAttribute(key, value) {attributes[key] = value;}, removeAttribute(key) {delete attributes[key];},
  closest(selector) {return selector === '#infoPopover' ? null : trigger;}, contains: node => node === trigger,
  getBoundingClientRect: () => ({left: 1390, top: 880, width: 32, bottom: 900})};
let hidden = true;
const tooltip = {style: {}, classList: {add() {hidden = true;}, remove() {hidden = false;}},
  getBoundingClientRect: () => ({width: 360, height: 80})};
const context = {window: {innerWidth: 1440, innerHeight: 900}, tooltipEl: tooltip,
  tooltipTrigger: null, tooltipDescription: null, isPopoverOpen: false};
vm.createContext(context);
for (const name of ['handleTooltipEnter', 'handleTooltipLeave', 'showTooltip', 'hideTooltip']) {
  const start = source.indexOf(`  function ${name}(`);
  vm.runInContext(source.slice(start, source.indexOf('\n  }', start) + 4), context);
}
context.handleTooltipEnter({target: trigger});
assert.equal(hidden, false); assert.equal(tooltip.textContent, expectedTitle);
assert.equal(attributes.title, undefined, 'Native title must be suspended during tooltip display');
assert.equal(attributes['data-suspended-title'], expectedTitle);
assert.equal(attributes['aria-describedby'], 'existingHint uiTooltip');
assert.equal(tooltip.style.left, '1072px'); assert.equal(tooltip.style.top, '794px');
context.handleTooltipLeave({target: trigger, relatedTarget: null});
assert.equal(hidden, true); assert.equal(attributes['aria-describedby'], 'existingHint');
assert.equal(attributes.title, expectedTitle, 'Native title must be restored on leave');
assert.equal(attributes['data-suspended-title'], undefined);
console.log('✓ Tooltip title/focus path preserves full text, viewport bounds and prior accessible descriptions.');

// Render the production help and exercise a context change before document dismissal.
class HelpNode {
  constructor(tag) { this.tag = tag; this.children = []; this.dataset = {}; this.attributes = {}; this.listeners = {}; }
  set innerHTML(value) { this.children = []; }
  appendChild(node) { this.children.push(node); return node; }
  setAttribute(key, value) { this.attributes[key] = value; }
  addEventListener(type, callback) { this.listeners[type] = callback; }
  focus() { this.focused = true; }
  querySelector(selector) { return this.children.find(node => selector.includes(`"${node.dataset.helpContext}"`)); }
}
const helpBody = new HelpNode('body');
const helpContext = { document: {createElement: tag => new HelpNode(tag)}, popoverBodyEl: helpBody,
  commands: require('../core/studio_commands.js') };
vm.createContext(helpContext);
const helpStart = source.indexOf('  function renderShortcutHelp(');
vm.runInContext(source.slice(helpStart, source.indexOf('\n  }', helpStart) + 4), helpContext);
helpContext.renderShortcutHelp('mosaic');
const flatten = node => [node, ...node.children.flatMap(flatten)];
let nodes = flatten(helpBody);
assert(nodes.some(node => node.tag === 'dd' && node.textContent === 'Pincel'));
assert(!nodes.some(node => node.tag === 'dd' && node.textContent === 'Caneta'));
let stopped = false;
helpBody.children[0].children[1].listeners.click({stopPropagation() { stopped = true; }});
nodes = flatten(helpBody);
assert(stopped, 'Replacing a context button must not trigger outside-click dismissal');
assert(nodes.some(node => node.tag === 'dd' && node.textContent === 'Caneta'));
assert(!nodes.some(node => node.tag === 'dd' && node.textContent === 'Pincel'));
assert(helpBody.children[0].children[1].focused, 'Focus follows the replacement context button');
assert.equal(helpBody.children[0].children[1].attributes['aria-pressed'], 'true');
assert.equal(helpBody.scrollTop, 0);
console.log('✓ Help separates catalog contexts and keeps the popover open and focused when switching.');

// Generic topics must use a real list; stray li elements bypass spacing and semantics.
const topicStart = source.indexOf('  function renderTopicBody(');
vm.runInContext(source.slice(topicStart, source.indexOf('\n  }', topicStart) + 4), helpContext);
helpContext.renderTopicBody({body: ['Selecionar formas.', 'SVG: <path> permanece texto.']});
assert.equal(helpBody.children.length, 1);
assert.equal(helpBody.children[0].tag, 'ul');
assert.equal(helpBody.children[0].children.length, 2);
assert(helpBody.children[0].children.every(node => node.tag === 'li'));
assert.equal(helpBody.children[0].children[1].textContent, 'SVG: <path> permanece texto.');
helpContext.renderTopicBody({body: ['Outro tópico.']});
assert.equal(helpBody.children[0].children.length, 1, 'Opening a new topic replaces the old list');
assert.equal(helpBody.scrollTop, 0);
console.log('✓ Generic information topics keep list semantics, literal text and reset scrolling.');
const propertySource = fs.readFileSync(require.resolve('../core/subtile_studio_ui.js'), 'utf8');
const actionKeys = ['unite', 'subtract', 'intersect', 'exclude', 'btnPropsDuplicateBuiltIn', 'btnVecPropDuplicate'];
const propertyButtons = actionKeys.map(key => ({id: key.startsWith('btn') ? key : '',
  dataset: key.startsWith('btn') ? {} : {boolOp: key}, classList: {add() {}},
  setAttribute() {}, getAttribute() {return '';}, textContent: '', innerHTML: ''}));
const propertyContext = vm.createContext({
  uiFormat: format,
  placeSelectionActionsInControlBar: () => {},
  document: {
    querySelectorAll: () => propertyButtons,
    getElementById: () => null,
    querySelector: () => null
  }
});
const iconStart = propertySource.indexOf('  function iconizePropertyActions()');
vm.runInContext(propertySource.slice(iconStart, propertySource.indexOf('\n  function refresh()', iconStart)) + '\niconizePropertyActions();', propertyContext);
for (let i = 0; i < propertyButtons.length; i++) {
  const key = actionKeys[i];
  const expectedName = key.startsWith('btn') ? 'copy' : key;
  assert(propertyButtons[i].innerHTML.startsWith(format.icon(expectedName, 18)),
    `Property rendering must retain the shared filled/copy icon: ${key}`);
  assert(propertyButtons[i].innerHTML.includes(`data-icon="${expectedName}"`),
    `Property action must name its registry icon: ${key}`);
}
assert(format.icon('intersect').includes('fill="currentColor"'));
assert(format.icon('exclude').includes('fill-rule="evenodd"'));
assert.notEqual(propertyButtons[2].innerHTML, propertyButtons[3].innerHTML);
console.log('✓ Property actions retain distinct filled boolean results and the library copy icon.');

assert(propertyButtons[4].innerHTML.includes('data-icon="copy"'), 'The protected-piece copy action must retain the copy icon');
console.log('✓ Visual tokens and property action icons verified.');

// Repeated refresh/iconizePropertyActions must keep Align + Pathfinder in #topPieceTransform idempotently.
const hostEl = { children: [], replaceChildren(...nodes) { this.children = nodes; nodes.forEach(n => { n.parentElement = hostEl; }); } };
const actionsNode = { parentElement: null, className: 'vec-selection-actions' };
const boolNode = { parentElement: null, className: 'vec-bool-strip' };
const propsHost = { querySelector: sel => (sel.includes('vec-selection-actions') && actionsNode.parentElement === propsHost ? actionsNode : null) };
const boolHost = { querySelector: sel => (sel.includes('vec-bool-strip') && boolNode.parentElement === boolHost ? boolNode : null), replaceChildren() { boolNode.parentElement = null; } };
actionsNode.parentElement = propsHost;
boolNode.parentElement = boolHost;
hostEl.querySelector = sel => (sel.includes('vec-selection-actions') ? hostEl.children.find(c => c === actionsNode) : hostEl.children.find(c => c === boolNode)) || null;
const pfSec = { classList: { hidden: false, toggle(_c, on) { this.hidden = on; } } };
const idemCtx = vm.createContext({
  document: {
    getElementById: id => ({ topPieceTransform: hostEl, tilePathfinderContainer: boolHost, tilePathfinderSection: pfSec, 'dock-workspace-tiles': { dataset: { selectionState: 'selected' } } }[id] || null),
    querySelector: sel => (sel.includes('#vecPropsContainer') ? propsHost.querySelector(sel) : null)
  }
});
const placeStart = propertySource.indexOf('  function placeSelectionActionsInControlBar()');
vm.runInContext(propertySource.slice(placeStart, propertySource.indexOf('\n  function iconizePropertyActions()', placeStart)) + '\nplaceSelectionActionsInControlBar(); placeSelectionActionsInControlBar();', idemCtx);
assert.equal(hostEl.children.length, 2, 'Idempotent placement must keep both selection actions and Pathfinder across refreshes');
assert.equal(pfSec.classList.hidden, true, 'Original Pathfinder section hides cleanly once strip moves to top control bar');

// Focusin without :focus-visible (e.g., modal cancel focus return) must not resurrect #uiTooltip.
let modalFocusVisible = false;
const focusTrigger = { dataset: {}, getAttribute: () => 'Cor', setAttribute() {}, removeAttribute() {},
  closest: s => s === '#infoPopover' ? null : focusTrigger, contains: n => n === focusTrigger,
  matches: () => modalFocusVisible, getBoundingClientRect: () => ({ left: 40, top: 40, width: 24, bottom: 64 }) };
hidden = true;
context.hideTooltip();
context.handleTooltipEnter({ type: 'focusin', target: focusTrigger });
assert.equal(hidden, true, 'Programmatic focus return without :focus-visible must not open #uiTooltip');
modalFocusVisible = true;
context.handleTooltipEnter({ type: 'focusin', target: focusTrigger });
assert.equal(hidden, false, 'Keyboard :focus-visible focus still shows #uiTooltip');
console.log('✓ #topPieceTransform idempotency & focusin tooltip suppression verified.');

// Regression guards for V3 visual polish round:
// A) #left-toolbar 2-col tool grids use row flow (never dense) so Mão + Zoom sit on the same row.
const toolGridRule = /#left-toolbar :is\(\.sidebar-section, \.sidebar-disclosure-body\) :is\(\.tools-grid-2col, \.vec-snap-row\)\s*\{([^}]*)\}/.exec(css);
assert(toolGridRule && /grid-auto-flow:\s*row\s*;/.test(toolGridRule[1]) && !/row\s+dense/.test(toolGridRule[1]),
  '#left-toolbar tool grids must use grid-auto-flow: row (not row dense) so Mão and Zoom stay paired');
assert(/#left-toolbar #mosaicToolsGrid > #toolPan,\s*#left-toolbar #vecToolsGrid > #btnTileViewPan\s*\{\s*grid-column-start:\s*1\s*;/.test(css),
  'Mão must force column 1 in both Mosaico and Peças 2-column tool grids');

// B) Biblioteca compact vertical cards keep compact default sizing, allow 75% zoom shrink, and wrap hover actions cleanly.
const libCardMin = parseFloat(resolve('--lib-card-min'));
assert(libCardMin >= 116 && libCardMin <= 156, `--lib-card-min (${libCardMin}px) must stay compact between 116px and 156px`);
const libActionsRules = [...css.matchAll(/#library-page \.lib-family-actions\s*\{([^}]*)\}/g)];
const lastWrapIdx = libActionsRules.reduce((idx, m, i) => (/flex-wrap:\s*wrap\s*;/.test(m[1]) ? i : idx), -1);
const lastNowrapIdx = libActionsRules.reduce((idx, m, i) => (/flex-wrap:\s*nowrap\s*;/.test(m[1]) ? i : idx), -1);
assert(lastWrapIdx > lastNowrapIdx,
  '#library-page .lib-family-actions must enforce flex-wrap: wrap after any legacy nowrap rule so compact cards never clip 7 action buttons');
assert(propertySource.includes('Math.max(96'),
  'applyLibraryThumbScale must allow --lib-card-min down to 96px at 75% zoom scale');

// C) Color Picker Nova/Anterior split swatch maintains a crisp divider.
const cpNewRule = /\.cp-compare-new\s*\{([^}]*)\}/.exec(css);
assert(cpNewRule && /border-bottom:\s*1px\s+solid/.test(cpNewRule[1]),
  '.cp-compare-new must draw a crisp dividing hairline above .cp-compare-old');

// D) Residual static subtile chrome labels stay migrated to Peça/peças.
const htmlSource = fs.readFileSync(require.resolve('../index.html'), 'utf8');
assert(/id="freezeCountLabel">\s*0 peças\s*</.test(htmlSource), '#freezeCountLabel static text must read "0 peças"');
assert(!/>\s*\+ Subtile\s*</.test(htmlSource), '#btnSwatchesManageTiles hidden label must not say "+ Subtile"');
assert(/id="libMgrCounterBadge"[^>]*>[^<]*peças</.test(htmlSource), '#libMgrCounterBadge static text must use "peças"');

// E) Review guards: unbreakable Biblioteca names wrap cleanly, coarse pointer keeps >=32px & respects slider scale,
//    single-column color swatches remain >=24px, tooltip promotes above open <dialog>, and tool flyout suppresses only once.
const libNameRules = [...css.matchAll(/#library-page \.lib-family-name\s*\{([^}]*)\}/g)];
assert(libNameRules.some(m => /overflow-wrap:\s*anywhere/.test(m[1])),
  '#library-page .lib-family-name must wrap unbreakable tokens with overflow-wrap: anywhere');
assert(/@media \(pointer: coarse\)[\s\S]*?#library-page \.lib-family-list\s*\{[^}]*max\(260px,\s*var\(--lib-card-min,\s*132px\)\)/.test(css),
  '@media (pointer: coarse) must enforce a 260px floor without clamping larger slider scales');
assert(/body\.toolbar-single-column #left-toolbar \.sidebar-color-chip[\s\S]*?width:\s*24px;\s*min-width:\s*24px;\s*height:\s*24px;\s*min-height:\s*24px;/s.test(css),
  'Single-column #left-toolbar color chips must stay >= 24x24px');

const flyoutSource = fs.readFileSync(require.resolve('../core/ui_tool_flyouts.js'), 'utf8');
assert(flyoutSource.includes('armSuppressNextClick') && flyoutSource.includes('clearSuppressNextClick'),
  'ui_tool_flyouts.js must reset suppressNextClick on pointer release/close so aborted gestures do not swallow later clicks');
assert(!/body\.right-dock-collapsed\s+\.dock-toggle-icon\s*\{\s*transform:\s*rotate\(180deg\)/.test(css),
  'Collapsed dock toggle already swaps right->left icon in sketch.js; CSS must not double-flip it 180deg');

let appendedToDialog = false;
let returnedToBody = false;
const fakeDialog = {
  contains: (node) => node === focusTrigger,
  appendChild: () => { appendedToDialog = true; }
};
const fakeBody = {
  appendChild: () => { returnedToBody = true; }
};
const modalTipCtx = vm.createContext({
  window: { innerWidth: 1440, innerHeight: 900 },
  document: { querySelector: (sel) => (sel === 'dialog[open]' ? fakeDialog : null), body: fakeBody },
  tooltipEl: { style: {}, parentElement: fakeBody, classList: { add() {}, remove() {} }, getBoundingClientRect: () => ({ width: 120, height: 32 }) },
  tooltipTrigger: null,
  tooltipDescription: null,
  isPopoverOpen: false
});
for (const name of ['showTooltip', 'hideTooltip']) {
  const start = source.indexOf(`  function ${name}(`);
  vm.runInContext(source.slice(start, source.indexOf('\n  }', start) + 4), modalTipCtx);
}
modalTipCtx.showTooltip('Restaurar cor anterior', focusTrigger);
assert.equal(appendedToDialog, true, '#uiTooltip must move inside open <dialog> so it renders above the modal backdrop');
modalTipCtx.tooltipEl.parentElement = fakeDialog;
modalTipCtx.hideTooltip();
assert.equal(returnedToBody, true, '#uiTooltip must return to document.body when hidden');

// F) V3 Polish round guards: minus-before-plus steppers, single-row Peças top bar, borderless menu kbd.
const fieldsSource = fs.readFileSync(require.resolve('../core/ui_fields.js'), 'utf8');
assert(/\[\[-1,\s*'minus',\s*'Diminuir'\],\s*\[1,\s*'plus',\s*'Aumentar'\]\]/.test(fieldsSource),
  'core/ui_fields.js enhanceProperties must place minus before plus');
for (const fieldId of ['topBrushRows', 'edgeVariabilityInput']) {
  const start = htmlSource.indexOf(`id="${fieldId}"`);
  const snippet = htmlSource.slice(start, htmlSource.indexOf('</label>', start));
  const minusIdx = snippet.indexOf('data-icon-slot="minus"');
  const plusIdx = snippet.indexOf('data-icon-slot="plus"');
  assert(minusIdx > -1 && plusIdx > -1 && minusIdx < plusIdx,
    `#${fieldId} stepper must place minus before plus`);
}
assert(/body\[data-studio-mode="tiles"\]\s*#top-control-bar\s*\{[^}]*flex-wrap:\s*nowrap\s*;/.test(css),
  'Peças #top-control-bar must stay single-row (flex-wrap: nowrap)');
assert(/\.menu-command kbd\s*\{[^}]*border:\s*0\s*;[^}]*background:\s*transparent\s*;/.test(css),
  'Menu shortcut hints (.menu-command kbd) must render borderless without empty padding box');

// G) Regression guards for 2560x1080 ultrawide + Gecko/Chromium UI fixes:
// - Workspace tabs (.studio-views) never occluded by stretching .app-menubar
// - Top-left tool icon centered with inline-flex
// - Top control bar and brush D4 actions strictly single-row (flex-wrap: nowrap)
// - Symmetry icons have transparent inner background (no double backgrounds)
// - Peças inspector omits unnecessary Bases block
// - Biblioteca toolbar avoids fragile display: contents layout
assert(/\.studio-heading \.app-menubar\s*\{[^}]*flex:\s*0\s+1\s+auto\s*;/.test(css),
  '.studio-heading .app-menubar must use flex: 0 1 auto so it never stretches over centered .studio-views tabs');
assert(/#top-control-bar #topToolContext \.top-tool-icon\s*\{[^}]*display:\s*inline-flex\s*;[^}]*align-items:\s*center\s*;[^}]*justify-content:\s*center\s*;/.test(css),
  '#topToolContext .top-tool-icon must center its SVG with inline-flex');
assert(/#top-control-bar #topBrushBuilder :is\(\.d4-mini-grid, \.supertile-builder-actions\)\s*\{[^}]*flex-wrap:\s*nowrap\s*;/.test(css),
  'Brush/Stamp D4 action groups in #top-control-bar must stay single-row (flex-wrap: nowrap)');
assert(/#panelSymmetryGroup :is\(\.sym-card-icon, \.block-sym-pill-icon, \.edit-scope-icon\)[\s\S]*?background:\s*transparent\s*;/.test(css),
  'Symmetry and scope icon wrappers must have transparent background (no double backgrounds)');
assert(!propertySource.includes('vec-presets-section'),
  'Peças inspector must not render the removed Bases (vec-presets-section) block');
assert(!/#library-page \.lib-mgr-filter-row\s*\{\s*display:\s*contents\s*;/.test(css),
  'Biblioteca .lib-mgr-filter-row must use explicit flexbox instead of fragile display: contents');
assert(!/#library-page \.lib-family-row:is\(:hover,\s*:focus-within\)\s*\.lib-family-actions/.test(css),
  'Biblioteca card actions must not stay stuck open on plain mouse-click :focus-within');
assert(/#library-page \.lib-family-name-line\s*\{[^}]*justify-content:\s*center\s*;/.test(css),
  'Biblioteca card title row must center-align consistently with card metadata');
assert(/#panel-edit-scope #canvasCenterSymControl > button:disabled\s*\{[^}]*opacity:\s*0\.36\s*;/.test(css),
  'Disabled Center symmetry buttons in Escopo must appear dimmed rather than active blue');
assert(/#top-control-bar :is\(#brushSizeControl, \.top-size-row\) \.brush-size-badge\s*\{[^}]*flex-direction:\s*row\s*;/.test(css),
  'Top control bar size badges (Girar/Preservar) must stay single-row');
const sketchSource = fs.readFileSync(require.resolve('../sketch.js'), 'utf8');
assert(sketchSource.includes("const selCmd = mosaicSelectionShape === 'brush' ? 'selectBrush' : 'selectRect';"),
  'syncContextPanel must show active selection tool name/icon instead of Carimbo when selecting');
assert(/#top-control-bar #ctxInspect\s*\{[^}]*flex-wrap:\s*nowrap\s*;/.test(css),
  '#top-control-bar #ctxInspect must keep Prancheta and Grade single-row (flex-wrap: nowrap)');
assert(sketchSource.includes("const showInspectDoc = !inTilesMode && activeTool === 'inspect';"),
  'syncEditWorkspaceUI must show #ctxInspect only when inspect is active in mosaic mode');

// H) Regression guards for #ctxInspect steppers, Peças empty-selection disabled styling & removed presetBlock crash:
const ctxInspectStart = htmlSource.indexOf('id="ctxInspect"');
const ctxInspectEnd = htmlSource.indexOf('id="ctxPaint"', ctxInspectStart);
const ctxInspectHtml = htmlSource.slice(ctxInspectStart, ctxInspectEnd);
assert(!ctxInspectHtml.includes('<label class="top-doc-field"'),
  '#ctxInspect fields must not wrap stepper buttons inside <label>');
for (const inputId of ['topCanvasW', 'topCanvasH', 'topGridRows', 'topGridCols', 'topSubdivision', 'topGridMargin', 'topPadding']) {
  const decRe = new RegExp(`class="step-btn"[^>]*data-step-target="${inputId}"[^>]*data-step-dir="-1"`);
  const incRe = new RegExp(`class="step-btn"[^>]*data-step-target="${inputId}"[^>]*data-step-dir="1"`);
  assert(decRe.test(ctxInspectHtml) && incRe.test(ctxInspectHtml),
    `#ctxInspect input #${inputId} must expose both -1 and +1 .step-btn controls`);
}
const topStepRule = /#top-control-bar \.top-doc-field \.step-btn\s*\{([^}]*)\}/.exec(css);
assert(topStepRule && /min-width:\s*24px/.test(topStepRule[1]),
  '#top-control-bar .top-doc-field .step-btn must enforce >= 24px target width');
assert(/#vecPropsContainer \.vec-prop-field input\[type="text"\]\s*\{[^}]*border:\s*0\s*;[^}]*background:\s*transparent\s*;/.test(css),
  '#vecPropsContainer .vec-prop-field input[type="text"] must strip native borders and background for empty-selection placeholders');
assert(!propertySource.includes('presetBlock'),
  'core/subtile_studio_ui.js must not reference removed presetBlock variable');

// I) Piece Studio prominent New, Save & Inline Rename controls:
const saveIconMarkup = format.icon('save');
assert(saveIconMarkup.includes('viewBox="0 0 24 24"') && saveIconMarkup.includes('data-icon="save"'),
  'UiFormat must expose a valid 24x24 vector save icon');
for (const pieceId of ['dock-piece-header', 'tileDockNameInput', 'btnTileDockRename', 'btnTileDockNew', 'btnTileDockSave', 'btnTileDockDuplicate', 'btnTileTopNew']) {
  assert(htmlSource.includes(`id="${pieceId}"`), `index.html must include #${pieceId} for Peças create/save/rename`);
}
assert(/#dock-piece-header\s*\{/.test(css) && /#dock-piece-header \.dock-piece-save-btn\.accent\s*\{/.test(css),
  'style.css must style #dock-piece-header and dirty .dock-piece-save-btn.accent state');

// J) Layer rows keep fixed, non-shifting positions for checkbox and all 5 actions:
assert(!/#panelTileLayersBody \.tile-layer-select-wrap\s*\{[^}]*width:\s*0\s*;/.test(css),
  '#panelTileLayersBody .tile-layer-select-wrap must stay visible without collapsing to width: 0');
assert(!/\.tile-layer-row:not\(:hover\):not\(:focus-within\) \.tile-layer-actions > button/.test(css),
  'Layer row action buttons must not collapse/pop on hover');
assert(!/\.tile-layer-row:not\(\.is-selected\):not\(:hover\):not\(:focus-within\) \.tile-layer-icon-btn\.danger\s*\{\s*visibility:\s*hidden/.test(css),
  'Layer delete action must not hide behind hover visibility');
assert(/#panelTileLayersBody \.tile-layer-select-wrap\s*\{[^}]*min-width:\s*24px/.test(css),
  '#panelTileLayersBody .tile-layer-select-wrap must preserve a fixed >= 24px slot');
assert(/#panelTileLayersBody \.tile-layer-icon-btn:disabled\s*\{[^}]*border-color:\s*transparent\s*;/.test(css),
  'Disabled layer reorder buttons must stay borderless and subdued');

console.log('✓ Left toolbar row pairing, single-row library actions, split color swatch divider, modal tooltip layering, flyout reset and V3 polish guards verified.');
