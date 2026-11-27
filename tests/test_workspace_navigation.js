// Navigation must preserve the document and recover focus across page/menu boundaries.
const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
class Element {
  constructor(id, tagName='DIV') {
    this.id=id; this.tagName=tagName; this.attrs={}; this.handlers={}; this.dataset={}; this.isConnected=true;
    const values=new Set();
    this.classList={add:v=>values.add(v),remove:v=>values.delete(v),contains:v=>values.has(v),toggle(v,on){if(on===undefined) on=!values.has(v);on?values.add(v):values.delete(v);return on;}};
  }
  setAttribute(k,v){this.attrs[k]=v;}
  getAttribute(k){return this.attrs[k] ?? null;}
  removeAttribute(k){delete this.attrs[k];}
  addEventListener(k,fn){this.handlers[k]=fn;}
  querySelectorAll(){return [];}
  focus(){documentStub.activeElement=this;}
  contains(target){for(let node=target;node;node=node.parentElement) if(node===this)return true;return false;}
  closest(selector){
    for(let node=this;node;node=node.parentElement){
      if(selector.startsWith('#') && node.id===selector.slice(1))return node;
      if(selector==='[hidden], .hidden' && (node.hidden||node.classList.contains('hidden')))return node;
      if(selector==='input,select,textarea' && ['INPUT','SELECT','TEXTAREA'].includes(node.tagName))return node;
    }
    return null;
  }
}
const ids=['library-page','libraryPageTitle','panel-tile-library-mgr','librarySelectionName','librarySelectionPreview','btnEditLibraryPiece','btnCloseLibrary','menu-library','app-menubar','menu-file','file-popup'];
const nodes=Object.fromEntries(ids.map(id=>[id,new Element(id)]));
const editor=new Element('editor-tool','BUTTON'), search=new Element('library-search','INPUT');
const body=new Element('body'); body.dataset={studioMode:'mosaic'};
const documentEvents={}, windowEvents={};
const documentStub={readyState:'complete',body,activeElement:editor,getElementById:id=>nodes[id]||null,
  querySelector:()=>null,querySelectorAll:selector=>selector==='.app-menu-trigger'?[nodes['menu-file']]:[],
  addEventListener:(key,fn)=>{documentEvents[key]=fn;}};
nodes['library-page'].hidden=true; nodes['library-page'].classList.add('hidden');
nodes.libraryPageTitle.parentElement=nodes['library-page']; search.parentElement=nodes['library-page'];
const group=new Element('group');group.parentElement=nodes['app-menubar'];nodes['menu-file'].parentElement=group;
nodes['menu-file'].setAttribute('aria-controls','file-popup');nodes['file-popup'].classList.add('hidden');
const originalState={selectedFamilyId:'family-A',zoom:125,tool:'paint',seed:1024,selectedShapeIds:['shape-1']};
const studioState=JSON.parse(JSON.stringify(originalState));
let prepared=0, refreshed=0, pushes=0;
const location={pathname:'/studio',search:'',hash:''};
const updateUrl=url=>{location.hash=url.includes('#')?url.slice(url.indexOf('#')):'';};
const windowStub={location,history:{pushState(_a,_b,url){pushes++;updateUrl(url);},replaceState(_a,_b,url){updateUrl(url);}},
  addEventListener:(key,fn)=>{windowEvents[key]=fn;},
  TileRegistry:{getFamilyById:id=>id==='family-A'?{name:'Família A'}:null},
  SubtileStudioUI:{state:studioState,prepareNavigation(){prepared++;},refresh(){refreshed++;}}};
const context={window:windowStub,document:documentStub,module:{exports:{}}};
vm.runInNewContext(fs.readFileSync(require.resolve('../core/workspace_navigation.js'),'utf8'),context);
const navigation=context.module.exports;
for(const [mode,keys] of Object.entries({mosaic:['axes','blocks','pieces','orbits'],tiles:['axes','grid','ports','margin','snap']})){
  for(const key of keys)assert(navigation.guideControlId(mode,key),`${mode} exposes ${key}`);
}
assert.equal(navigation.guideControlId('mosaic','grid'),null);
assert.equal(navigation.guideControlId('tiles','orbits'),null);
const html=fs.readFileSync(require.resolve('../index.html'),'utf8');
const popup=id=>html.split(`id="${id}"`)[1].split('<div class="app-menu-group">')[0];
const fileMenu=popup('menu-file-popup'), libraryMenu=popup('menu-library-popup'), viewMenu=popup('menu-view-popup');
assert(!fileMenu.includes('btnImportSubtileSvg')&&!fileMenu.includes('btnExportSubtileSvg'),'SVG subtiles belong to Library');
assert(libraryMenu.includes('btnImportSubtileSvg')&&libraryMenu.includes('btnExportSubtileSvg'));
assert(libraryMenu.includes('export-groups'));
assert(!viewMenu.includes('btnToggleRightDock'),'Panel collapse belongs to the dock');
assert.equal(navigation.isLibraryOpen(),false);
assert.equal(navigation.openLibrary(),true);
assert.equal(nodes['library-page'].hidden,false);
assert(body.classList.contains('library-page-open'));
assert.equal(documentStub.activeElement,nodes.libraryPageTitle);
assert.equal(nodes.librarySelectionName.textContent,'Família A');
assert.equal(location.hash,'#biblioteca');
navigation.openLibrary();
assert.equal(prepared,1,'Repeated opens must not re-finalize editor gestures');
assert.equal(pushes,1,'Repeated opens must not add duplicate history entries');
navigation.closeLibrary();
assert.equal(documentStub.activeElement,editor,'Returning restores the previously focused tool');
assert.equal(nodes['library-page'].hidden,true);
assert.equal(location.hash,'');
assert.deepStrictEqual(studioState,originalState,'Library navigation must preserve document, zoom, tool and selection');
assert(refreshed>=2);
navigation.openLibrary();location.hash='';windowEvents.popstate();
assert.equal(navigation.isLibraryOpen(),false,'Browser Back returns to the editor');
location.hash='#biblioteca';windowEvents.hashchange();
assert.equal(navigation.isLibraryOpen(),true,'Library deep links open the page');
function event(key,target){return {key,target,preventDefault(){this.prevented=true;},stopPropagation(){this.stopped=true;}};}
let escape=event('Escape',search);documentEvents.keydown(escape);
assert.equal(navigation.isLibraryOpen(),true,'Escape in a search field must not leave the Library');
escape=event('Escape',nodes.libraryPageTitle);documentEvents.keydown(escape);
assert.equal(navigation.isLibraryOpen(),false);assert(escape.prevented&&escape.stopped);
const arrow=event('ArrowDown',nodes['menu-file']);documentEvents.keydown(arrow);
assert.equal(nodes['menu-file'].getAttribute('aria-expanded'),'true');
assert.equal(documentStub.activeElement,nodes['menu-file'],'Menus with no enabled actions keep focus on a visible trigger');
documentEvents.keydown(event('Escape',nodes['menu-file']));
assert.equal(nodes['menu-file'].getAttribute('aria-expanded'),'false');
assert.equal(documentStub.activeElement,nodes['menu-file']);
// Invisible mode-hidden lastEditorFocus must fall back to visible studio view button.
const hiddenBtn = new Element('btnHiddenMode', 'BUTTON');
hiddenBtn.getClientRects = () => [];
const mosaicViewBtn = new Element('mosaicViewBtn', 'BUTTON');
mosaicViewBtn.dataset = { studioView: 'mosaic' };
documentStub.querySelector = sel => sel.includes('data-studio-view="mosaic"') ? mosaicViewBtn : null;
documentStub.activeElement = hiddenBtn;
navigation.openLibrary();
navigation.closeLibrary();
assert.equal(documentStub.activeElement, mosaicViewBtn, 'closeLibrary must avoid display:none focus targets');
// Clicking "Ajuda e atalhos" must stop bubbling (preventing immediate document outside-click dismissal) and open shortcuts help.
const helpCalls = [];
windowStub.InfoUI = { showPopover(topic, trigger) { helpCalls.push({ topic, trigger }); } };
const helpCmd = new Element('menuHelpCmd', 'BUTTON');
helpCmd.dataset = { menuAction: 'help' };
helpCmd.closest = sel => (sel === '.menu-command' ? helpCmd : null);
let helpClickStopped = false;
nodes['app-menubar'].handlers.click({ target: helpCmd, stopPropagation() { helpClickStopped = true; } });
assert.equal(helpClickStopped, true, 'Menu command clicks must stopPropagation so popovers opened by menus are not dismissed on the same click');
assert.deepStrictEqual(helpCalls, [{ topic: 'shortcuts', trigger: null }], 'Ajuda e atalhos must open the centered shortcuts popover directly');
// Pressing Escape while #infoPopover is open inside Biblioteca must NOT close Biblioteca.
navigation.openLibrary();
documentStub.querySelector = sel => sel.includes('#infoPopover:not(.hidden)') ? { id: 'infoPopover' } : null;
const escWithHelp = event('Escape', nodes.libraryPageTitle);
documentEvents.keydown(escWithHelp);
assert.equal(navigation.isLibraryOpen(), true, 'Escape while #infoPopover is open must leave Biblioteca open so InfoUI closes the popover first');
assert.equal(Boolean(escWithHelp.stopped), false, 'Escape while #infoPopover is open must propagate to InfoUI');
documentStub.querySelector = () => null;
navigation.closeLibrary();

// Opening Biblioteca on file:// or when History API throws SecurityError must still sync [data-studio-view] tabs & inspector.
const viewBtns = ['mosaic', 'tiles', 'library'].map(v => {
  const b = new Element(`view-${v}`, 'BUTTON');
  b.dataset = { studioView: v };
  if (v === 'mosaic') b.setAttribute('aria-current', 'page');
  return b;
});
const fileNodes = Object.fromEntries(ids.map(id => [id, new Element(id)]));
fileNodes['library-page'].hidden = true;
fileNodes['library-page'].classList.add('hidden');
const fileBody = new Element('body');
fileBody.dataset = { studioMode: 'tiles' };
const fileDoc = {
  readyState: 'complete',
  body: fileBody,
  activeElement: new Element('tileEditor', 'BUTTON'),
  getElementById: id => fileNodes[id] || null,
  querySelector: () => null,
  querySelectorAll: sel => (sel === '[data-studio-view]' ? viewBtns : sel === '.app-menu-trigger' ? [fileNodes['menu-file']] : []),
  addEventListener: () => {}
};
const fileWin = {
  location: { protocol: 'file:', pathname: '/D:/app/index.html', search: '', hash: '' },
  history: {
    pushState() { throw new Error('SecurityError'); },
    replaceState() { throw new Error('SecurityError'); }
  },
  addEventListener: () => {},
  TileRegistry: { getFamilyById: id => (id === 'family-A' ? { name: 'Família A', builtIn: true } : null) },
  SubtileStudioUI: { state: { selectedFamilyId: 'family-A' }, prepareNavigation() {}, refresh() {} }
};
const fileCtx = { window: fileWin, document: fileDoc, module: { exports: {} } };
vm.runInNewContext(fs.readFileSync(require.resolve('../core/workspace_navigation.js'), 'utf8'), fileCtx);
const fileNav = fileCtx.module.exports;
assert.equal(fileNav.openLibrary(), true);
assert.equal(viewBtns.find(b => b.dataset.studioView === 'library').getAttribute('aria-current'), 'page',
  'Biblioteca tab must have aria-current="page" even on file:// where pushState is blocked');
assert.equal(viewBtns.find(b => b.dataset.studioView === 'tiles').getAttribute('aria-current'), null,
  'Peças tab must clear aria-current="page" when opening Biblioteca on file://');
assert.equal(fileNodes.librarySelectionName.textContent, 'Família A');
fileNav.closeLibrary();
assert.equal(viewBtns.find(b => b.dataset.studioView === 'tiles').getAttribute('aria-current'), 'page',
  'Closing Biblioteca on file:// must restore aria-current="page" to Peças');

// Switching from Biblioteca directly to Mosaico (from Peças) or Peças (from Mosaico) via [data-studio-view] tabs.
const tabBtns = ['mosaic', 'tiles', 'library'].map(v => {
  const b = new Element(`tab-${v}`, 'BUTTON');
  b.dataset = { studioView: v };
  if (v === 'tiles') b.setAttribute('aria-current', 'page');
  return b;
});
const switchNodes = Object.fromEntries(ids.map(id => [id, new Element(id)]));
switchNodes['library-page'].hidden = true;
switchNodes['library-page'].classList.add('hidden');
const switchBody = new Element('body');
switchBody.dataset = { studioMode: 'tiles' };
const switchDoc = {
  readyState: 'complete',
  body: switchBody,
  activeElement: new Element('tileControl', 'BUTTON'),
  getElementById: id => switchNodes[id] || null,
  querySelector: sel => tabBtns.find(b => sel.includes(`data-studio-view="${b.dataset.studioView}"`)) || null,
  querySelectorAll: sel => (sel === '[data-studio-view]' ? tabBtns : sel === '.app-menu-trigger' ? [switchNodes['menu-file']] : []),
  addEventListener: () => {}
};
let openTilesCalls = 0, closeTilesCalls = 0, navRefreshCalls = 0;
const switchWin = {
  location: { protocol: 'https:', pathname: '/studio', search: '', hash: '' },
  history: { pushState() {}, replaceState() {} },
  addEventListener: () => {},
  TileRegistry: { getFamilyById: () => ({ name: 'Família A' }) },
  SubtileStudioUI: {
    state: { selectedFamilyId: 'family-A' },
    prepareNavigation() {},
    refresh() { navRefreshCalls++; },
    openTilesStudio() { openTilesCalls++; switchBody.dataset.studioMode = 'tiles'; },
    closeTilesStudio() { closeTilesCalls++; switchBody.dataset.studioMode = 'mosaic'; }
  }
};
const switchCtx = { window: switchWin, document: switchDoc, module: { exports: {} } };
vm.runInNewContext(fs.readFileSync(require.resolve('../core/workspace_navigation.js'), 'utf8'), switchCtx);
const switchNav = switchCtx.module.exports;

switchNav.openLibrary();
assert.equal(switchNav.isLibraryOpen(), true);
const refreshesAfterOpen = navRefreshCalls;
tabBtns.find(b => b.dataset.studioView === 'mosaic').handlers.click();
assert.equal(switchNav.isLibraryOpen(), false, 'Clicking Mosaico tab in Biblioteca must close Biblioteca');
assert.equal(closeTilesCalls, 1, 'Switching from Biblioteca to Mosaico while in Peças must close Tiles Studio');
assert.equal(openTilesCalls, 0);
assert.equal(switchBody.dataset.studioMode, 'mosaic');
assert.equal(navRefreshCalls, refreshesAfterOpen, 'Mode-switching closeLibrary must skip redundant pre-switch refresh');
assert.equal(tabBtns.find(b => b.dataset.studioView === 'mosaic').getAttribute('aria-current'), 'page');
assert.equal(tabBtns.find(b => b.dataset.studioView === 'tiles').getAttribute('aria-current'), null);
assert.equal(tabBtns.find(b => b.dataset.studioView === 'library').getAttribute('aria-current'), null);

switchNav.openLibrary();
assert.equal(switchNav.isLibraryOpen(), true);
tabBtns.find(b => b.dataset.studioView === 'tiles').handlers.click();
assert.equal(switchNav.isLibraryOpen(), false, 'Clicking Peças tab in Biblioteca must close Biblioteca');
assert.equal(openTilesCalls, 1, 'Switching from Biblioteca to Peças while in Mosaico must open Tiles Studio');
assert.equal(switchBody.dataset.studioMode, 'tiles');
assert.equal(tabBtns.find(b => b.dataset.studioView === 'tiles').getAttribute('aria-current'), 'page');
assert.equal(tabBtns.find(b => b.dataset.studioView === 'mosaic').getAttribute('aria-current'), null);
assert.equal(tabBtns.find(b => b.dataset.studioView === 'library').getAttribute('aria-current'), null);

console.log('✓ Library page preserves editor state, browser navigation, focus and input Escape behavior.');
console.log('✓ Menu keyboard focus remains visible when every command is disabled.');
console.log('✓ Ajuda e atalhos menu command stops propagation, opens shortcuts help, and Escape keeps Biblioteca open.');
