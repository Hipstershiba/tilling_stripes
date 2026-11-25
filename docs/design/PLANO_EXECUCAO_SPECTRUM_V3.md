# Plano de Execucao — Reforma Visual & UX Adobe Spectrum Darkest (V3)

Este documento e o **playbook executavel multi-sessao** para implementar a revisao visual, ergonomica, de fluxo e de iconografia do **Tiling Stripes Studio** a partir do baseline atual (V2), garantindo continuidade segura entre agentes e conversas.

---

## 1. Quadro Vivo de Status (Atualizar ao Concluir Cada Frente)

| Frente | Escopo | Status | Dependencias |
|---|---|---|---|
| **Frente 0** | Organizacao `docs/design/`, arquivamento dos 4 mockups, skill `.agents/skills/adobe-ui-design-system/`, regras permanentes em `AGENTS.md`/`GEMINI.md`/`SKILL.md`, limpeza de emojis em docs/scripts e gate inicial em `test_icon_system.js` | **CONCLUIDA** (24/11/2026) | — |
| **Frente 1** | Registro unico `core/ui_format.js` (novos glifos + correcao de colisoes), eliminacao dos 5 SVGs manuais, 2 CSS-chevrons e todos os icones Unicode; correcao de `#brushRatioLock` e `.grid-choice-trigger`; `tools/icon_board.html` dinamico; gate estrito completo em `tests/test_icon_system.js` | **CONCLUIDA** (24/11/2026) | Frente 0 |
| **Frente 2** | Consolidacao das 6 folhas CSS em `style.css` (remocao das 5 folhas `core/ui_*_refinement.css` / `compact_workspace.css`), tokens Adobe Spectrum Darkest, zero checkboxes nativos, fix `<kbd>` visiveis, fix corte `#left-toolbar` 125% DPI, fix `#statusHoverInspector` em `1440x900` / `1280x720`, alvos `>= 24px`, `.info-btn` no hover | **CONCLUIDA** (24/11/2026) | Frente 1 |
| **Frente 3** | Padrao Adobe Puro: novo `core/ui_tool_flyouts.js` (slots agrupados), `#toolEraser` visivel (`E`), `#ctxPaint` devolvido a `#top-control-bar`, `#dock-generator` / `#dock-export` no `#right-dock`, `#btnTileSnapToggle` visivel, menus contextuais por ambiente e fix de foco em `core/workspace_navigation.js` | **CONCLUIDA** (24/11/2026) | Frente 2 |
| **Frente 4** | Overlays Adobe: Color Picker 2D HSB centralizado (`margin: auto`) com previa ao vivo em `core/ui_color_picker.js`; tooltips ricos Adobe sem duplicacao nativa em `ui_info.js` | **CONCLUIDA** (24/11/2026) | Frente 2 |
| **Frente 5** | Fluxos Integrados Pecas & Biblioteca: `#tileQuickStrip` inline em Pecas, popover D4 `2x4` a esquerda do rail, limpeza de pecas protegidas; Biblioteca instantanea (0 ms delay), acoes no hover, `Importar SVG`, switches *Ativo no Mosaico* por conjunto/peca e previa `2x2` D4 | **CONCLUIDA** (24/11/2026) | Frente 3 |
| **Frente 6** | Atualizacao dos testes estruturais (`test_visual_system_v2.js`, `test_ui_layout_contract.js`, `test_ui_microcopy.js`), bateria `node tests/run_all.js`, auditoria visual Headless Chromium (`1920x1080`, `1440x900`, `1280x720`, `1093x614`), atualizacao docs e `scripts/sync_knowledge.ps1` | **CONCLUIDA** (24/11/2026) | Frentes 1–5 |
| **Polimento Pos-V3** | Ajustes ultrawide `2560x1080`, navegacao e rotacao da Biblioteca em `file://` (`core/workspace_navigation.js`), cartoes compactos da Biblioteca (`132px` base / zoom `75%-175%`), remoção de Bases em Pecas, faixa contextual `#ctxInspect` (`Prancheta` e `Grade` na `Inspecao`) e trava central / clamping de pan no viewport (`sketch.js`, `test_viewport_pan_zoom.js`) | **CONCLUIDA** (24/11/2026) | Frente 6 |

---

## 2. Inventario de Bugs e Desvios Auditados no Baseline (Arquivo : Linha)

Qualquer agente executando as Frentes 1–6 deve confirmar a resolucao de cada item abaixo:

1. **Color Picker abre preso em `(0, 0)` cobrindo logo e menus:** `* { margin: 0; padding: 0; }` (`style.css:70-74`) anula `margin: auto` de `#studioColorDialog`; `core/ui_color_picker.js` carece de area 2D HSB, comparacao *Anterior / Nova* e previa ao vivo.
2. **Todos os 16 `<kbd>` ocultos em `#infoPopover` e `#dirtyGuardDialog`:** `core/ui_compact_workspace.css:335-336` aplica `body:not(.library-page-open) kbd { display: none; }`.
3. **Tooltips duplicados (nativo + `#uiTooltip`):** `ui_info.js:436-475` le `title` sem suspende-lo temporariamente durante o hover/foco.
4. **`#statusHoverInspector` colapsado (`0 px`) ja em `1440x900`:** confirmado no runtime com dock aberto (Mosaico e Pecas), deixando separador `|` solto no vazio; em `1280x720` ambos `#statusGridInfo` e `#statusHoverInspector` zeram.
5. **Corte de controles em `#left-toolbar` a `1093x614` (`1366x768 @ 125% DPI`):** `core/ui_workspace_refinement.css:66,91` aplica `overflow: hidden` no `#left-toolbar` e em `.subtile-left-pane`, cortando `#btnSwapColors` (`+21 px`) e `#toggleTileGuidePadding` (`+15 px`) no modo 1-coluna.
6. **Bug de foco na saida da Biblioteca:** `core/workspace_navigation.js:231,235` chama `byId('btnStudioTilesMode')?.focus()`, mas esse botao esta `display: none` (`ui_workspace_refinement.css:67`), fazendo o foco cair em `#btnHelp`.
7. **5 SVGs manuais fora de `core/ui_format.js` + 2 CSS-chevrons + Unicode icons:**
   - `core/ui_fields.js:63` (`btnOpenBrushPreview`), `L81` (`brushRatioLock`), `L94` (`toggleToolbarColumns`);
   - `core/subtile_studio_ui.js:1883` (SVG manual `"T"` de renomear familia);
   - `core/ui_toolbar_refinement.css:127` (`mask: url("data:image/svg+xml...")` em `#btnVecPropToPath`);
   - Chevrons por borda CSS em `core/ui_compact_workspace.css:279,316`;
   - Glifos Unicode na UI: `sketch.js:1660,1693,1708,1712,4165`; `core/subtile_studio_ui.js:1328,1627,2174-2181,2712`; `core/ui_fields.js:34,71,188`; `index.html:68-75,240,703,746-747,775,777,807`; `core/d4_symmetry.js:17-24`;
   - 13 icones registrados ausentes em `tools/icon_board.html`.
8. **Colisoes semanticas de icones:** `eye` usado para isolar em `sketch.js:1663`; `copy` usado para abrir no editor em `sketch.js:3558` (31 botoes); `edit` usado em 3 papeis (`index.html:1129`, `subtile_studio_ui.js:1663,1905`); `import` vs `toBack` indistinguiveis em Camadas.
9. **Botoes abaixo de `24 px` por estado:** Mosaico (`33` botoes: `toggleToolbarColumns` `71x18`, `btnSwapColors` `18x18`, `.family-studio-jump-btn` `26x20` x31); `#railFlyoutBrush` (`+5`: `22x28` x4 e `22x22`); Pecas protegido (`5`: `.tile-prev-btn` 22px altura); Pecas editavel (`+10`: `.tile-layer-icon-btn` `23x26` e `.property-steppers button` `20x26`).
10. **Bug de sincronizacao em `#brushRatioLock`:** `core/ui_fields.js:84-88` altera `.value` sem disparar `input`/`change` nem respeitar `max`.
11. **Menus mortos & elementos ocultos:** `Objeto` 0/9 em Mosaico, `Arquivo` 0/2 em Pecas; `#btnTileSnapToggle` oculto (`ui_toolbar_refinement.css:124`); `#toolEraser` ausente em `#left-toolbar` (`studio_commands.js:46` tem `controls: []`); `Mao`/`Zoom` desalinhados em 2 linhas no modo Pecas; `.grid-choice-trigger` (`1/6`) sem borda/chevron; 11 `.info-btn` ocultos (`ui_compact_workspace.css:229`) + 8 topicos orfaos em `ui_info.js`.
12. **Biblioteca com friccao:** delay artificial de `280 ms` em `core/subtile_studio_ui.js:1718-1721`; duplo-clique ignorado em pecas padrao (`L1715`); botoes de acao permanentes em todos os cartoes (`ui_library_refinement.css:246`); sem botao `Importar SVG` na barra; sem controle de participacao no gerador do Mosaico; dois icones `export` identicos.
13. **Vocabulario residual:** `"subtiles"` / `"Subtile"` no rodape (`sketch.js:4166,4188`); `"Clonar"` vs `"Carimbo"` divergentes; 145 `!important` e regras duplicadas 7x em 5 folhas CSS que cegam os testes estaticos.

---

## 3. Especificacao Detalhada das Frentes 1 a 6

### Frente 1 — Iconografia Unica & Limpeza de Vazamentos
- **Arquivos:** `core/ui_format.js`, `core/ui_fields.js`, `core/subtile_studio_ui.js`, `core/d4_symmetry.js` (somente se labels de UI precisarem de variante vetorial mantendo exportacoes puras), `sketch.js`, `index.html`, `tools/icon_board.html`, `tests/test_icon_system.js`.
- **Acoes:**
  1. Adicionar em `core/ui_format.js`: `check`, `dash`, `dragGrip`, `rename`, `columnsToggle`, `convertToPath`, `d4Variants`, `openInStudio`, micro-glifos `d4Id`..`d4Mad`, e ajustar `toFront`/`toBack` para barras de camada.
  2. Trocar os 5 SVGs manuais, 2 CSS-chevrons e todos os glifos Unicode por `UiFormat.icon(...)` / `data-icon-slot`. (Garantir `pointer-events: none` nos `<svg>` dentro de alcas arrastaveis como `dragGrip` para nao quebrar `dragstart`).
  3. Corrigir colisoes `isolate`, `openInStudio`, `rename` e `user`.
  4. Corrigir `#brushRatioLock` (`ui_fields.js:84-88`) e borda/chevron de `.grid-choice-trigger` (`1/6`).
  5. Trocar `"Subtile"`/`"subtiles"` por `"Peca"`/`"pecas"` no rodape (`sketch.js:4166,4188`) e `"Clonar"` por `"Carimbo"` (`ui_info.js`, `index.html`).
  6. Tornar `tools/icon_board.html` 100% dinamico com `UiFormat.iconNames()`.
  7. Escalar `tests/test_icon_system.js` para validar: 0 emojis (`\p{Extended_Pictographic}`), 0 icones Unicode em HTML/JS, 0 `<svg` fora de `core/ui_format.js` (cobrindo todo `core/*.js`), 0 `mask: url("data:image/svg+xml` em CSS, e paridade 100% com `icon_board.html`.
- **Nota de transicao:** durante a Frente 1 (antes da Frente 2 remover `ui_compact_workspace.css` / `ui_toolbar_refinement.css`), remover o `mask: url("data:image/svg+xml...")` de `ui_toolbar_refinement.css:127` e os CSS-chevrons de `ui_compact_workspace.css:279,316` imediatamente para o novo gate passar.

### Frente 2 — Consolidacao CSS & Adobe Spectrum Darkest
- **Arquivos:** `style.css`, `index.html`, remocao de `core/ui_workspace_refinement.css`, `core/ui_pieces_refinement.css`, `core/ui_library_refinement.css`, `core/ui_compact_workspace.css`, `core/ui_toolbar_refinement.css`.
- **Acoes:**
  1. Migrar regras uteis das 5 folhas extras para `style.css` organizado por secoes (Tokens `:root`, Reset/Base, Superficies 5-partes, Controles Unificados, Mosaico, Pecas, Biblioteca, Dialogos/Overlays, Responsivo).
  2. Remover os 5 `<link>` do `index.html` e deletar os 5 arquivos CSS extras.
  3. Aplicar paleta Adobe Spectrum Darkest (`#141414`, `#1e1e1e`, `#262626`, `#2e2e2e`, `#2680eb`), `radius 3-4px`, zero `!important` estrutural.
  4. Converter todos os checkboxes nativos em switches/chips flat.
  5. Garantir `#left-toolbar { overflow-y: auto; scrollbar-width: none; }`, `#statusHoverInspector` visivel em `1440x900` e `1280x720`, alvos `>= 24x24 px`, `<kbd>` visivel em `#infoPopover`/`#dirtyGuardDialog`, e `.info-btn` visivel no hover/foco do cabecalho.

### Frente 3 — Padrao Adobe Puro (Control Bar, Dock, Tool Flyouts, Menus)
- **Arquivos:** `core/ui_tool_flyouts.js` (NOVO), `index.html`, `core/studio_commands.js`, `core/workspace_navigation.js`, `sketch.js`, `core/subtile_studio_ui.js`.
- **Acoes:**
  1. Criar `core/ui_tool_flyouts.js` e carrega-lo em `index.html` (respeitando ordem de scripts antes de `sketch.js`).
  2. Agrupar slots em Mosaico (`Selecao: Shift+M/W`, `Transformar: R/O`) e Pecas (`Caneta: P/C`, `Formas: M/L/G/U/\`), mantendo `Mao (H)` + `Zoom (Z)` pareados e adicionando `#toolEraser` (`E`) visivel.
  3. Devolver `#ctxPaint` completo (incluindo `L x A`, trava de proporcao, snap, preview, D4) para `#top-control-bar` contextual; devolver `#dock-generator` ao topo de `#right-dock` e `#dock-export` ao rodape de `#right-dock`.
  4. Reexibir `#btnTileSnapToggle` no modo Pecas.
  5. Atualizar `core/workspace_navigation.js` para menus contextuais coerentes por ambiente e foco ao fechar Biblioteca no `[data-studio-view]` visivel.

### Frente 4 — Overlays Adobe (Color Picker 2D HSB + Tooltips Ricos)
- **Arquivos:** `core/ui_color_picker.js`, `ui_info.js`, `style.css`.
- **Acoes:**
  1. Centralizar `#studioColorDialog` (`margin: auto`) e implementar picker 2D HSB completo (canvas 2D S/B + barra Hue + comparador *Anterior/Nova* + `#HEX`/HSB/RGB + swatches + live preview com reversao em Cancelar/Escape).
  2. Em `ui_info.js`, suspender `title` (`data-suspended-title`) em `showTooltip()` e restaurar em `hideTooltip()`, renderizar tooltip estruturado (`Nome` + `<kbd>` + dica opcional) e validar os 19 topicos + central `?`.

### Frente 5 — Fluxos Integrados (`Pecas` + `Biblioteca`)
- **Arquivos:** `core/subtile_studio_ui.js`, `index.html`, `style.css`, `sketch.js`.
- **Acoes:**
  1. **Pecas:** implementar `#tileQuickStrip` ancorado na base do viewport (troca rapida no conjunto, `+` Nova, Duplicar, renomear inline); organizar Variantes D4 em popover `2x4` a esquerda do rail com botao `close`; limpar estado de peca protegida (`Duplicar para editar`); compactar `Usar no mosaico`. (Se em `1093x614` o artboard cair abaixo de `360x360`, adicionar toggle compacto de recolhimento do filmstrip).
  2. **Biblioteca:** remover delay de `280 ms` (`subtile_studio_ui.js:1718-1721`), habilitar duplo-clique em pecas padrao, ocultar acoes dos cartoes em repouso (hover/focus/active + `@media (pointer: coarse)`), adicionar botao `Importar SVG` na barra, diferenciar icones de exportacao, implementar toggle *Ativo no Mosaico* por conjunto (`Conjuntos`) e por peca (sincronizado com `enabledFamilies`), filtro *Ativas no Mosaico*, destaque no botao `Editar` e previa continua `2x2` D4 no inspetor direito.

### Frente 6 — Testes Estruturais, Verificacao Visual e Graphify
- **Arquivos:** `tests/test_visual_system_v2.js`, `tests/test_ui_layout_contract.js`, `tests/test_ui_microcopy.js`, `README.md`, `docs/MANUAL_MANUTENCAO.md`.
- **Acoes:**
  1. Atualizar assertions de tokens e layout em `test_visual_system_v2.js`, `test_ui_layout_contract.js` e `test_ui_microcopy.js` para validar `style.css` unico, tokens Spectrum Darkest, ausencia dos 5 patch CSS, `#toolEraser`, `#tileQuickStrip` e `<kbd>` visivel em `#infoPopover`/`#dirtyGuardDialog`.
  2. Executar `node tests/run_all.js` (obrigatorio sair com `0` e 100% `PASSED`).
  3. Validar no Chromium headless (`1920x1080`, `1440x900`, `1280x720`, `1093x614`) todos os 3 ambientes, Tool Flyouts, Color Picker, Atalhos (`16/16 <kbd>`), Tooltips sem duplicacao, zero botoes `< 24px`, zero checkboxes nativos e inspetor de hover visivel.
  4. Atualizar `README.md`, `docs/MANUAL_MANUTENCAO.md` e o Quadro de Status acima; rodar `.\scripts\sync_knowledge.ps1`.

---

## 4. Protocolo de Retomada entre Conversas / Novos Agentes

Ao iniciar uma nova sessao para continuar este plano (ou criar funcionalidades apos o plano):
1. Consultar o grafo AST antes de ler arquivos brutos: `.\.venv\Scripts\python.exe -m graphify query "<tema>"`.
2. Ler `docs/design/PLANO_EXECUCAO_SPECTRUM_V3.md` (conferir o Quadro de Status), `docs/design/DESIGN_SYSTEM_ADOBE_SPECTRUM.md` e `docs/design/referencias/README.md`.
3. Verificar as skills `.agents/skills/adobe-ui-design-system/SKILL.md` e `.agents/skills/tiling-invariants-gate/SKILL.md`.
4. Executar **uma frente por ciclo**, garantindo que todos os **60 IDs congelados** de `tests/test_ui_control_registry.js`, a algebra D4 e a persistencia v3 permaneçam intactos.
5. Rodar `node tests/run_all.js` ao final da frente, atualizar o Quadro de Status deste arquivo e sincronizar o Graphify (`.\scripts\sync_knowledge.ps1`).

---

## 5. Re-plan if (Sinais para Reavaliacao com Usuario)
- Alguma suite em `tests/` nao prevista na Frente 6 depender de classes ou seletores das 5 folhas CSS removidas.
- A insercao do `#tileQuickStrip` em Pecas comprimir a prancheta vetorial abaixo de `360x360 px` em `1280x720` ou `1093x614` mesmo no modo compacto.
- A consolidacao CSS revelar conflito com o canvas offscreen do Spout ou com `#brushEditorDialog`.
- A substituicao do handle `dragGrip` em Camadas/Conjuntos interferir nos eventos HTML5 `dragstart`/`drop`.
