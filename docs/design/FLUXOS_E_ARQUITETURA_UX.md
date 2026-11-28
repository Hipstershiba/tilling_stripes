# Fluxos de Uso e Arquitetura UX — Tiling Stripes Studio

Este documento detalha a geografia das superfícies, os menus contextuais e as quatro jornadas principais da aplicacao (**Gerador de Mosaicos**, **Edicao & Refino**, **Criacao de Tiles (`Pecas`)** e **Gestao de Tiles (`Biblioteca`)**), alinhadas ao padrao **Adobe Photoshop / Illustrator / Bridge**.

---

## 1. Geografia das Cinco Superficies (Padrao Adobe Puro)

```
+-----------------------------------------------------------------------------------+
| #app-menubar (36px): Arquivo Editar Objeto Exibir Biblioteca Ajuda | Mosaico Pecas Biblioteca | Undo Redo Spout |
+-----------------------------------------------------------------------------------+
| #top-control-bar (44px): [Icone Ferramenta] | Opcoes 100% Contextuais a Ferramenta Ativa |
+--------+------------------------------------------------------+-----+-------------+
| #left- | #workspace-viewport (flex-order: 1)                  |#util|#right-dock |
| tool-  |   Pasteboard #141414                                 | rail| (320px /    |
| bar    |   + Artboard (Mosaico ou Peca)                       |(40p)|  40px rec.) |
| (88px) |   + #tileQuickStrip (apenas no modo Pecas)           |     | #dock-gen   |
| Slots  |------------------------------------------------------| Hist| Simetria /  |
| Guias  | #status-bar (32px): Zoom | Dimensoes | Hover | Spout | Doc | Escopo +    |
| FG/BG  |                                                  [?] | Peca| Pecas (ou   |
| (ord 0)|                                                      | D4  | Forma+Cam.) |
|        |                                                      | Bib | #dock-export|
+--------+------------------------------------------------------+-----+-------------+
```

### Contrato de Cada Superficie

1. **Menu Bar (`.studio-heading` / `#app-menubar`, 36 px):**
   - Esquerda: Menus desktop (`Arquivo`, `Editar`, `Objeto`, `Exibir`, `Biblioteca`, `Ajuda`) dinamicos conforme ambiente ativo (nunca menus mortos com 0 comandos habilitados).
   - Centro: Abas de ambiente (`Mosaico`, `Pecas`, `Biblioteca`) com destaque azul discreto no ambiente ativo.
   - Direita: Undo/Redo rapidos (`Ctrl+Z` / `Ctrl+Shift+Z`) e indicador compacto Spout.

2. **Control Bar (`#top-control-bar`, 44 px — 100% Contextual):**
   - Ancora esquerda (`#topToolContext`): icone da ferramenta ativa (sem duplicar texto quando icon-only).
   - **Em Mosaico:**
     - `Inspecionar (V)`: exibe `#ctxInspect` contextual direto no topo com **Prancheta** (`L x A`, inverter, trava, ajustar a grade) e **Grade** (`R x C`, divisao do bloco, inverter, trava, `1:1`, `M`, `P`), em sincronia bidirecional com `#panel-document`.
     - `Pincel (B)` / `Borracha (E)` / `Carimbo (S)`: exibe `#ctxPaint` completo direto no topo — `L x A` (`#topBrushRows`, `#topBrushCols`), `#brushRatioLock`, `#btnToggleBrushSnap`, `#btnOpenBrushPreview` e acoes rapidas D4 (`+90`, `-90`, `flipX`, `flipY`, `0°`).
     - `Girar (R)` / `Espelhar (O)`: exibe `#rotateToolOptionsWrap` (tamanho, encaixe ao bloco, Conjunto/Individual, Tipo apenas em Girar).
     - `Preservar (F)`: exibe `#freezeToolOptionsWrap` (contagem, Preservar/Liberar, tamanho, encaixe, limpar).
     - `Selecao (Shift+M / W)`: exibe `#selectionSummary` (dimensoes, pecas selecionadas, limpar).
     - `Mao (H)` / `Zoom (Z)`: apenas identidade da ferramenta.
   - **Em Pecas:**
     - Exibe badge da peca e botao compacto `Nova peca` (`#btnTileTopNew`), ferramenta ativa, 6 alinhamentos, 2 distribuicoes, 4 booleanos Pathfinder (`unite`, `subtract`, `intersect`, `exclude`), botao visivel `#btnTileSnapToggle` (Snap na grade), dropdown de divisao (`1/6` com borda e `chevronDown`) e chips flat de `Preencher` / `Traco`.
   - **Proibicao:** Controles estaticos de geracao e exportacao (`Gerar`, `Seed`, `Historico`, `Exportar`) NUNCA voltam para `#top-control-bar`; os parametros canonicos de `Prancheta` e `Grade` permanecem sempre acessiveis em `#panel-document` no flyout `#railFlyoutDocument` (e espelhados apenas no contexto de `Inspecionar`).

3. **Barra Lateral Esquerda (`#left-toolbar`, flex `order: 0`, 88 px em 2 cols / 44 px em 1 col):**
   - Alternador superior `#toggleToolbarColumns` usando icone `columnsToggle` (duplo chevron Adobe).
   - **Slots Agrupados estilo Illustrator/Photoshop (`core/ui_tool_flyouts.js`):**
     - Slots com sub-ferramentas mostram micro-triangulo vetorial no canto inferior direito (`[data-tool-group]`).
     - Clique curto ativa a ferramenta atual do slot; clique longo (`240 ms`) ou clique direito abre flyout escuro a direita; atalho de teclado seleciona a variante e promove seu icone ao slot.
     - Todos os `<button id="...">` permanecem no DOM (compatibilidade garantida com `tests/test_ui_control_registry.js` e handlers existentes).
   - **Mapa de Slots em Mosaico:**
     1. `Inspecionar` (`V`) — slot simples (`#toolInspect`)
     2. `Selecao` — grupo: `Retangulo` (`Shift+M`, `#toolSelectRect`) + `Pincel de selecao` (`W`, `#toolSelectBrush`)
     3. `Pincel` (`B`) — slot simples (`#toolPaint`)
     4. `Borracha` (`E`) — slot simples **visivel** (`#toolEraser`, aplica `#84`)
     5. `Carimbo` (`S`) — slot simples (`#toolStamp`, `C` captura)
     6. `Transformar` — grupo: `Girar` (`R`, `#toolRotate`) + `Espelhar` (`O`, `#toolMirror`)
     7. `Preservar` (`F`) — slot simples (`#toolFreeze`, `Shift+F` limpa)
     8. `Mao` (`H`) e `Zoom` (`Z`) — par de navegacao na mesma linha (`#toolPan`, `#toolZoom`)
   - **Mapa de Slots em Pecas:**
     1. `Selecao` (`V`, `#vecToolSelect`)
     2. `Selecao direta` (`A`, `#vecToolDirect`)
     3. `Caneta` — grupo: `Caneta` (`P`, `#vecToolPen`) + `Curvar` (`C`, `#vecToolCurve`)
     4. `Formas` — grupo: `Retangulo` (`M`, `#vecToolRect`), `Elipse` (`L`, `#vecToolEllipse`), `Poligono` (`G`, `#vecToolPolygon`), `Arco` (`U`, `#vecToolArc`), `Linha` (`\`, `#vecToolLine`)
     5. `Mao` (`H`) e `Zoom` (`Z`) — obrigatoriamente **pareados lado a lado na mesma linha**.
   - **Secao Inferior Compartilhada:** 4 guias visuais icon-only + swatches FG/BG sobrepostos estilo Photoshop (`X` inverte; clique abre Color Picker 2D HSB centralizado).
   - **Rolagem:** `overflow-y: auto; scrollbar-width: none` para zero cortes em `1093x614` (`1366x768 @ 125% DPI`).

4. **Viewport Central (`#workspace-viewport`, flex `order: 1`):**
   - Pasteboard `#141414` calmo com pan 2D e zoom suave.
   - Em **Pecas**, ancora o **Quick Tile Filmstrip (`#tileQuickStrip`)** na base do pasteboard, acima da barra de status.
   - **Barra de Status (`#status-bar`, 32 px):**
     - Esquerda: controles de zoom (`-`, preset, `+`, Ajustar `0`, `1:1`).
     - Centro: dimensoes/grade (`#statusGridInfo`) + separador + **`#statusHoverInspector`** (prioridade de exibicao garantida em `1440x900` e `1280x720`; quando estreito demais, compacta `#statusGridInfo` e oculta nome do Spout primeiro, escondendo separadores adjacentes a elementos ocultos).
     - Direita: indicador de salvamento, toggle Spout + nome, e botao `?` (`#btnHelp`).

5. **Trilho de Utilitarios (`#utility-rail`, flex `order: 2`, 40 px) + Dock Direito (`#right-dock`, flex `order: 3`, 320 px):**
   - **`#utility-rail`:** botoes icon-only verticais que abrem flyouts persistentes a esquerda (fecham clicando no mesmo botao ou abrindo outro item do rail, nunca por clique fora):
     - Em Mosaico: `Historico` (`#dock-history`), `Documento` (`#railToggleDocument`), `Pecas permitidas` (`#railTogglePieces`), atalho `Biblioteca` (`#railOpenLibrary`).
     - Em Pecas: `Variantes D4` (`#piecesUtilityRail` -> `#piecesVariantsFlyout` em grade **2x4** com cabecalho `"D4"` e botao `close`).
   - **`#right-dock` (estatico por modo, recolhivel a 40 px via `--dock-rail-w` por `#btnToggleRightDock`):**
     - **Em Mosaico:** `#dock-generator` fixo no topo (`Gerar` CTA azul + `#seedInput` com setas prev/next + switch flat `Encaixe` + campo `Variedade`); meio com abas `Simetria | Escopo` (botoes 100% icon-only em grade uniforme 5-col / 6-col) + paleta `Pecas` rolavel internamente; `#dock-export` fixo no rodape (`SVG/PNG` + botao download).
     - **Em Pecas (`304px`):** cabecalho fixo `#dock-piece-header` no topo do dock (renomeacao inline `#tileDockNameInput` + `#btnTileDockRename`, CTA `Nova peca`, `Salvar` com `Ctrl+S` destacando alteracoes pendentes e `Duplicar`), paineis `Forma` (transformacao `X, Y, L, A, °`, preenchimento/traco flat, presets) e `Camadas` (lista rolavel com drag-grip, olho, cadeado e barra de acoes no rodape), mais botao compacto `Usar no mosaico` no rodape.

---

## 2. Jornadas dos Quatro Pilares do Produto

### Jornada 1 — Gerador de Mosaicos
1. Usuario ajusta dimensoes/grade no flyout **Documento** (`L/A`, `R/C`, `M/P`, `1:1`) e escolhe quais conjuntos/pecas participam no flyout **Pecas permitidas** (ou diretamente via toggles da **Biblioteca**).
2. Seleciona modo de simetria (`mandala_d4`, `kaleidoscope`, `rotational_c4`, `bilateral_d2`) e simetria de bloco no topo do `#right-dock`.
3. Opcionalmente ativa **Encaixe por bordas** (switch flat) e regula **Variedade** (`0-100%`).
4. Clica em **`Gerar`** (ou pressiona `G`): o snapshot anterior (`DocumentSnapshot.collectParams` + `attachDocument`) e salvo para `Ctrl+Z` atravessar geracoes; o **Historico** no Utility Rail registra todas as sementes geradas.

### Jornada 2 — Edicao & Refino
1. **`Inspecionar (V)`**: passar o cursor sobre o mosaico exibe imediatamente bloco, celula, ID da peca e orientacao D4 em `#statusHoverInspector` (visivel ja em `1440x900` e `1280x720`); setas navegam historico de geracoes.
2. **`Pincel (B)` & `Borracha (E)`**: configuracao imediata na `#top-control-bar` (`L x A`, trava de proporcao, encaixe ao bloco, ampliar editor, giros/espelhos D4); paleta de pecas sempre visivel abaixo de Simetria no `#right-dock`; `E` aplica `#84` e `B` restaura ultimo pincel nao vazio.
3. **`Selecao (Shift+M / W)` & `Carimbo (S)`**: delimitar area, mover sem alterar origem ate soltar, ou capturar (`C` / `Alt+arraste`) e aplicar com o escopo de simetria ativo (`Q` / `Tab` cicla escopos `1..6`).
4. **`Girar (R)` / `Espelhar (O)` & `Preservar (F)`**: rotacionar/espelhar respeitando orientacoes D4 ou congelar celulas contra novas geracoes (`Shift+F` libera todas).
5. **Cores (`FG/BG`)**: clicar nas amostras abre o Color Picker 2D HSB centralizado com previa ao vivo e reversao garantida em `Cancelar` / `Escape`.

### Jornada 3 — Criacao de Tiles (`Pecas`)
1. Entrada via aba `Pecas`, `Ctrl+E`, icone `openInStudio` na paleta de Mosaico ou `Editar` / duplo-clique na Biblioteca.
2. **Criacao, renomeacao e salvamento sem atrito (`#dock-piece-header` e `#tileQuickStrip`):** no topo do `#right-dock`, o usuario renomeia a peca inline, cria uma nova com `Nova peca` ou aplica/confirma alteracoes com `Salvar` (`Ctrl+S`); no rodape do pasteboard (`#tileQuickStrip`), navega pelas miniaturas do conjunto atual e tambem conta com `+ Nova`, duplicar e renomear inline sem precisar sair para a Biblioteca.
3. **Peca padrao protegida (built-in):** exibe estado limpo com acao unica `Duplicar para editar`, eliminando a linha confusa de controles desabilitados.
4. **Edicao vetorial:** usa slots agrupados (`Caneta/Curvar`, `Formas`), opcoes de alinhamento/Pathfinder/Snap/Grade (`1/6`) na `#top-control-bar`, `Forma` + `Camadas` no `#right-dock`, e consulta as 8 orientacoes resultantes no flyout **D4 (`2x4`)** do `#utility-rail`.
   - **Cantos dinâmicos na Seleção direta (`A`):** os círculos na prancheta ajustam em tempo real os vértices em que segmentos retos ou Bézier formam um ângulo. Sem âncoras selecionadas, o gesto vale para toda a forma. Selecione âncoras para ajustar apenas esses cantos. `Alt`+clique no círculo ou as setas verticais durante o arraste alternam entre arredondado, invertido e chanfro. O inspetor na barra de status mostra o tipo e a medida durante o gesto.
   - **Traço em Peças.** Ajuste a espessura em porcentagem da peça e a ponta em **Aparência** para a seleção atual. Sem seleção, **Opções** da Linha e da Caneta permite definir o próximo traço. A espessura inicial é 8%, e a sessão usa os últimos ajustes de espessura e ponta para os novos traços.
   - **Caneta (`P`):** clique posiciona uma âncora de canto. Clique e arraste para criar alças Bézier, com prévia na prancheta. `Shift` restringe a direção a passos de 45° e `Alt` durante o arraste libera a alça de saída. Clique na primeira âncora para fechar ou arraste para ajustar a alça de chegada. `Enter` ou `Ctrl`+clique (`Cmd` no Mac) conclui um caminho aberto. Na forma selecionada, `Alt`+arraste recria as alças de uma âncora e `Alt`+clique as remove. Os gestos ficam na prancheta e são descritos na ajuda contextual.
5. Retorna ao mosaico em 1 clique (`Usar no mosaico` ou aba `Mosaico`), com o tile recem-criado pronto para pintar ou sortear.

### Jornada 4 — Gestao de Tiles (`Biblioteca` — Adobe Bridge)
1. Entrada via aba `Biblioteca` ou icone no `#utility-rail`.
2. **Organizacao em `Conjuntos` (sidebar esquerda):** lista pastas/conjuntos com contagem e **switch flat *Ativo no Mosaico*** que habilita ou desabilita todo o conjunto em `allowedTiles` do gerador do Mosaico.
3. **Galeria limpa e fluida:**
   - Clique seleciona **instantaneamente** (zero delay artificial de 280 ms); duplo-clique abre no editor `Pecas` (inclusive pecas padrao, para inspecao/copia).
   - Em repouso, cartoes exibem apenas miniatura, identificador e um ponto azul discreto (`6 px`) quando ativos no gerador. A barra de acoes em linha unica (`Ativo no Mosaico`, `Editar`/`Inspecionar`, `Duplicar`, alem de `Subir`, `Descer`, `Renomear` e `Excluir` em pecas customizadas) aparece somente no `:hover` / `:focus-within` / `.active`.
   - Filtros na barra superior: `Todos`, `Padrao`, `Meus` (`user`), **`Ativas no Mosaico`**, alem de busca, `+ Nova`, **`Importar SVG`**, JSON e slider de escala.
4. **Inspetor direito estilo Bridge:** exibe previa ampliada + **previa continua 2x2 D4**, nome editavel, conjunto, switch *Ativo no Mosaico*, indicadores de compatibilidade D4 e CTA azul **`Editar`**.

---

## 3. Matriz de Menus Contextuais por Ambiente

Para eliminar menus mortos (0 comandos ativos), `core/workspace_navigation.js` deve adaptar visibilidade/habilitacao por ambiente:

| Menu | Mosaico | Pecas | Biblioteca |
|---|---|---|---|
| **Arquivo** | Exportar mosaico | **Nova peca**, **Salvar peca (`Ctrl+S`)**, **Importar SVG...**, **Exportar SVG da peca** | Voltar ao estudio, Importar/Exportar conjuntos |
| **Editar** | Desfazer/Refazer, Limpar selecao (quando houver regiao selecionada), Copiar/Colar captura | Desfazer/Refazer, Selecionar tudo (`Ctrl+A`), Limpar selecao, Duplicar (`Ctrl+D`), Excluir (`Del`) | Buscar, Selecionar |
| **Objeto** | Girar/Espelhar selecao ou bloco, Simetrizar, Limpar preservacao (`Shift+F`) | Criar copia editavel, Converter em caminho, Girar/Espelhar D4, Booleanas Pathfinder (4) | Acoes do item selecionado (Editar, Duplicar, Ativo no Mosaico, Excluir) |
| **Exibir** | Zoom (`0`, `1`, `+`, `-`), Guias de Mosaico (`Eixos`, `Blocos`, `Pecas`, `Orbitas`), Spout | Zoom (`0`, `1`, `+`, `-`), Guias de Pecas (`Eixos`, `Grade`, `Portas`, `Margem`, `Encaixar na grade`) | Tamanho das miniaturas, Filtros |
| **Biblioteca** | Gerenciar biblioteca, Importar/Exportar SVG/JSON, Conjuntos, Nova peca, Restaurar padrao | Idem | Idem |
| **Ajuda** | Ajuda e atalhos (`?`) | Ajuda e atalhos (`?`) | Ajuda e atalhos (`?`) |

**Foco na saida da Biblioteca:** Ao fechar a Biblioteca para `Mosaico` ou `Pecas`, o foco vai para o botao visivel da aba ativa (`[data-studio-view="mosaic"]` / `[data-studio-view="tiles"]`) ou para o ultimo elemento conectado visivel — nunca para `#btnStudioTilesMode` oculto.
