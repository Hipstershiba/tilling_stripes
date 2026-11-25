# Design System — Tiling Stripes Studio (Adobe Spectrum Darkest)

Este documento define o sistema visual, tokens, regras de minimalismo textual, iconografia vetorial unica, controles unificados e governanca de evolucao continua do **Tiling Stripes Studio**, inspirado diretamente na suite desktop **Adobe (Photoshop, Illustrator e Bridge 2025-2026)**.

---

## 1. Principios de Direcao Visual e Hierarquia

1. **Protagonismo absoluto da obra:** O mosaico (ou a peca vetorial em edicao) sobre o pasteboard `#141414` ocupa a maior area calma da janela. Nenhum elemento de interface deve competir cromaticamente com as cores da composicao.
2. **Hierarquia por camadas neutras:** O contraste entre zonas e obtido por degraus calibrados de cinza neutro escuro (`#141414` -> `#1e1e1e` -> `#262626` -> `#2e2e2e`) e fios planos de `1 px` (`#333333`), sem sombras exageradas em paineis fixos nem cartoes arredondados estilo dashboard web.
3. **Acento cirurgico:** O azul Adobe (`#2680eb` / `#378ef0`) e reservado exclusivamente para:
   - Ferramenta ativa no `#left-toolbar` ou sub-menu;
   - Aba de ambiente ativa (`Mosaico`, `Pecas`, `Biblioteca`), modo de simetria/escopo selecionado, camada/peca selecionada e selecoes vetoriais;
   - Switches booleanos ligados;
   - CTA primario unico (`Gerar` no Mosaico, `Editar` no inspetor da Biblioteca, `OK`/`Aplicar` em dialogos).
4. **Uniformidade total entre ambientes:** Menus, Control Bar, Toolbars, Docks, Rail, Overlays e Biblioteca compartilham os mesmos tokens, raios, espacamentos, alturas de controle e familia iconografica.
5. **Minimalismo orientador:** A interface elimina texto repetitivo e frases de instrucao, substituindo rotulos redundantes por icones vetoriais claros apoiados por tooltips ricos Adobe e ajuda sob demanda.

---

## 2. Tokens CSS Canonicos (`:root` — Adobe Spectrum Darkest)

Na consolidacao da Frente 2 (arquivo unico `style.css`), todos os valores visuais devem derivar destes tokens:

| Token | Valor Canonico | Papel Semantico |
|---|---|---|
| `--bg-pasteboard` | `#141414` | Fundo do canvas/pasteboard e backdrop da galeria da Biblioteca |
| `--bg-panel` | `#1e1e1e` | Paineis laterais (`#left-toolbar`, `#utility-rail`, `#right-dock`), menu bar, status bar |
| `--bg-panel-header` | `#262626` | `#top-control-bar`, cabecalhos de secao/painel, barra de acoes da Biblioteca |
| `--bg-control` | `#2e2e2e` | Campos numericos, inputs de busca, dropdowns, botoes secundários, chips |
| `--bg-control-hover` | `#383838` | Hover em botoes neutros, itens de menu e linhas de lista |
| `--bg-selected` | `#1d3a5c` | Superficie de selecao secundaria (item selecionado, aba interna, hover ativo) |
| `--border-subtle` | `#333333` | Divisores de 1 px entre superficies e bordas de inputs/cartoes |
| `--border-strong` | `#464646` | Hover em bordas, divisores de grupos e bordas de tooltips/popovers |
| `--border-focus` | `#4b9cf5` | Contorno de foco teclado (`outline: 2px solid var(--border-focus)`) |
| `--accent-blue` | `#2680eb` | Ferramenta ativa, switch ligado, CTA primario `Gerar`, selecao primaria |
| `--accent-blue-hover` | `#378ef0` | Estado hover do CTA primario e acento de alta enfase |
| `--text-primary` | `#f5f5f5` | Texto principal, valores numericos, nomes em menus e icones ativos |
| `--text-secondary` | `#cbcbcb` | Rotulos secundarios, subtitulos de tooltip, icones em repouso |
| `--text-muted` | `#a6a6a6` | Prefixos de campo (`X`, `Y`, `L`, `A`), contadores discretos, itens desabilitados |
| `--menu-bar-h` | `36px` | Barra global de menus e abas de ambiente |
| `--top-bar-h` | `44px` | Control Bar 100% contextual a ferramenta ativa |
| `--status-bar-h` | `32px` | Barra de status inferior (zoom, dimensoes, inspetor hover, Spout, `?`) |
| `--left-tool-w` | `88px` (`44px` em 1 col) | Largura de `#left-toolbar` (2 colunas compactas / 1 coluna) |
| `--dock-rail-w` | `40px` | Largura fixa do trilho `#utility-rail` |
| `--right-dock-w` | `320px` (`304px` em `Pecas`, `40px` recolhido) | Largura do `#right-dock` expandido e recolhido (`--dock-rail-w`) |
| `--control-h` | `30px` | Altura padrao de campos numericos, dropdowns e botoes de barra |
| `--radius-control` | `3px` | Raio padrao de botoes, inputs, keycaps `<kbd>` e chips |
| `--radius-card` | `4px` | Raio padrao de flyouts, popovers, dialogos e cartoes da Biblioteca |
| `--font-section` | `11px` | Cabecalhos de secao e rotulos compactos (`tabular-nums` em numeros) |

### Regra de Ergonomia e Alvos Minimos
- **Alvo interativo minimo:** **>= 24 x 24 px** em todo botao clicavel da interface (sem excecoes para `.family-studio-jump-btn`, `.tile-layer-icon-btn`, `.property-steppers button`, `#btnSwapColors`, `.tile-prev-btn` ou `#toggleToolbarColumns`).
- Em janelas baixas e notebooks com escala de 125% DPI (`1366x768` -> viewport efetivo `1093x614`), `#left-toolbar` DEVE permitir rolagem vertical discreta (`overflow-y: auto; scrollbar-width: none`) para que nenhum controle de cor ou guia seja cortado.

---

## 3. Contrato de Minimalismo Textual ("Minimalismo Adobe")

Para reduzir ruido visual e maximizar o espaco de trabalho sem perder clareza:

### Onde o texto e PERMITIDO
1. **Barra de Menus Superior:** `Arquivo`, `Editar`, `Objeto`, `Exibir`, `Biblioteca`, `Ajuda` e respectivos comandos dentro dos popups.
2. **Abas de Ambiente:** `Mosaico`, `Pecas`, `Biblioteca`.
3. **Titulos de Painel (1 palavra):** `Gerador`, `Simetria`, `Escopo`, `Pecas`, `Forma`, `Camadas`, `Conjuntos`, `Exportar`.
4. **Prefixos de Campo Numerico (1 letra ou sigla tecnica):** `L`, `A`, `X`, `Y`, `°`, `M`, `P`, `R`, `C`, `#`, `H`, `S`, `B`, `R`, `G`, `B` e o formato selecionado (`SVG` / `PNG`).
5. **CTAs Primarios Especificos:** `Gerar` (Mosaico), `Editar` (Biblioteca), `Nova`, `Importar SVG`, botoes de dialogos modais (`Cancelar`, `OK`, `Aplicar`, `Excluir`) e nomes editaveis do usuario (nome de peca/conjunto).
6. **Dados dinamicos de status/inspecao:** coordenadas, resolucao em pixels, zoom (`100%`), ID da peca e transformacao no rodape.

### Onde o texto visivel e PROIBIDO (100% Icon-Only + Tooltip Rico Adobe)
1. Todas as ferramentas em `#left-toolbar` (inclusive sub-ferramentas nos slots agrupados).
2. Todos os modos de simetria (`mandala_d4`, `kaleidoscope`, `rotational_c4`, `bilateral_d2` e opcoes de bloco).
3. Todos os 6 escopos de edicao (`1..6`) e simetrias de centro.
4. Todas as transformacoes D4 (`r90`, `r270`, `mx`, `my`, reset), alinhamentos (6), distribuicoes (2), operacoes booleanas Pathfinder (4) e acoes de camadas.
5. Todas as guias visuais (`Eixos`, `Blocos`, `Pecas`, `Orbitas`, `Grade`, `Portas`, `Margem`, `Snap`).
6. Acoes auxiliares de paleta (`Todos`, `Nenhum`, `Inverter`, `Aleatorias`, `Limpar busca`) e acoes de cartoes na Biblioteca (reveladas apenas no hover/selecao).
7. **Zero frases explicativas permanentes** na tela em qualquer painel, estado vazio ou subtitulo. Toda explicacao vive em `INFO_TOPICS` (`ui_info.js`), no tooltip rico ou em dialogos transitorios (`role="dialog"`).

### Vocabulario Canonico da Interface
- Sempre usar **`Peca` / `Pecas`** na interface visivel (nunca `Subtile` / `subtiles` em texto exibido ao usuario, inclusive no rodape de inspecao).
- Sempre usar **`Carimbo`** para a ferramenta `S` (nunca alternar com `Clonar`).
- Sempre usar **`Bloco` / `blocos`** e **`Prancheta`** (nunca `supertile` ou `canvas` no chrome).

---

## 4. 8o Invariante — Iconografia Vetorial Unica & Tolerancia Zero a Emojis

Este e um invariante nao-negociavel do projeto, verificado automaticamente por `tests/test_icon_system.js`:

1. **Tolerancia Zero a Emojis:** E terminantemente proibido o uso de emojis (`\p{Extended_Pictographic}`, `\p{Emoji_Presentation}`, blocos Unicode `U+1F000..U+1FAFF`, `U+2600..U+27BF`) como icone ou decoracao em qualquer arquivo de interface (`index.html`, `sketch.js`, `ui_info.js`, `core/*.js`, `style.css`), script (`scripts/*.js`) ou documentacao viva (`AGENTS.md`, `GEMINI.md`, `README.md`, `docs/README.md`, `docs/MANUAL_MANUTENCAO.md`, `docs/design/**/*.md`, `.agents/skills/**/*.md`).
2. **Proibicao de Simbolos Unicode como Icone na UI:** Nao usar caracteres Unicode tipograficos ou setas/dingbats (`check`, `X`, chevrons, setas direcionais, pontos de arraste `⋮⋮`, `+`/`-` em botoes de acao, hexagono, etc.) como icone de botao, item de menu, badge D4 ou gatilho na interface. Todos esses elementos devem usar glifos vetoriais do registro.
3. **Fonte Unica da Verdade (`core/ui_format.js`):**
   - Todo icone nasce de `ICON_PATHS` em `core/ui_format.js`, renderizado por `UiFormat.icon(name, size)` ou slot estatico `<span class="icon-slot" data-icon-slot="name" data-icon-size="16"></span>` hidratado no boot por `UiFormat.hydrateIcons()`.
   - Grade: `viewBox="0 0 24 24"`, area viva `20 x 20` (margem segura `2 px`), `stroke="currentColor"`, `stroke-linecap="round"`, `stroke-linejoin="round"`.
   - Escala optica obrigatoria (o registro calcula automaticamente o `stroke-width` para manter peso visual constante):
     - `12 px` -> `stroke-width: 2.33`
     - `14 px` -> `stroke-width: 2`
     - `16 px` -> `stroke-width: 1.75` (padrao)
     - `18 px` -> `stroke-width: 1.56`
     - `22 px` -> `stroke-width: 1.27`
   - `fill="currentColor"` e reservado para semantica de resultado/selecao/copia espelhada e para o glifo solido `pen` (origem: `pen-tool-svgrepo-com.svg`).
   - **Proibido SVG inline ou Data-URI em CSS:** nenhum modulo fora de `core/ui_format.js` pode conter `<svg` de icone, `mask: url("data:image/svg+xml...")` ou chevrons desenhados com bordas CSS (`::before` + `border` + `rotate`). A unica excecao para `data:image/svg+xml` em CSS sao cursores de ponteiro do mouse (`cursor: url(...)`).
4. **Um Nome = Um Significado (Sem Colisoes Semanticas):**
   - Aliases intencionais devem estar explicitamente declarados em `ALIAS_GROUPS` em `tests/test_icon_system.js` (atualmente `['flipX', 'mirror', 'symmetry']`).
   - Correcoes obrigatorias de colisao mapeadas para a Frente 1:
     - Isolar conjunto/familia (`#railFlyoutPieces`): usar **`isolate`** (nunca `eye`, reservado para visibilidade de camada).
     - Abrir familia padrao no editor (`#panel-edit-brush` `.family-studio-jump-btn`): usar **`openInStudio`** (nunca `copy`, reservado para duplicar).
     - Renomear grupo ou familia na Biblioteca: usar **`rename`** (nunca `edit`, reservado para abrir editor vetorial; e remove o SVG manual `"T"`).
     - Filtro "Meus" na Biblioteca: usar **`user`** (nunca `edit`).
     - Reordenar camadas `toFront` / `toBack`: distinguir visualmente de `import` (usar barras de pilha de camadas em `toFront`/`toBack`).
   - Novos glifos canonicos a registrar na Frente 1: `check`, `dash`, `dragGrip`, `rename`, `columnsToggle` (duplo chevron Adobe), `convertToPath`, `d4Variants`, `openInStudio` e micro-glifos `d4Id`, `d4R90`, `d4R180`, `d4R270`, `d4Mx`, `d4My`, `d4Md`, `d4Mad`.
5. **Prancha Viva Sincronizada (`tools/icon_board.html`):** deve gerar a exibicao dinamicamente a partir de `UiFormat.iconNames()`, garantindo 100% de cobertura sem desvios.

---

## 5. Controles Unificados, Tooltips, Color Picker e Ajuda Contextual

1. **Zero Checkboxes Nativos:** Nenhum `<input type="checkbox">` visivel pode aparecer com estilo padrao do navegador. Controles booleanos (`Encaixe por bordas`, `Preencher`, `Traco`, seletor de camada, `Ativo no Mosaico`, `Live preview`) devem usar:
   - **Switch Flat Adobe** (`28 x 16 px`, trilho `#3a3a3a` -> `#2680eb`, pino circular `#e6e6e6`), ou
   - **Chip Toggle Flat** com estado `[aria-pressed="true"]` / `:has(input:checked)` estilizado em `#2680eb` / `--bg-selected`.
2. **Tooltips Ricos Adobe (`ui_info.js`):**
   - Ao passar o mouse ou focar um controle, `showTooltip()` DEVE suspender o atributo nativo `title` (`data-suspended-title`) e restaura-lo em `hideTooltip()`, **eliminando 100% dos tooltips nativos duplicados**.
   - Layout do tooltip `#uiTooltip`: titulo em negrito leve (`#f5f5f5`), badge `<kbd>` estilizado com atalho a direita e subtitulo curto opcional (`--text-secondary`, `11px`) quando existir dica breve.
3. **Color Picker 2D HSB Estilo Photoshop (`core/ui_color_picker.js`):**
   - O `<dialog id="studioColorDialog">` DEVE abrir centralizado na viewport (`margin: auto` restaurado sobre o reset universal).
   - Estrutura obrigatoria: area 2D Saturação x Brilho (`<canvas>`), barra vertical Matiz (Hue), bloco comparativo dividido **Anterior / Nova** (clicar em *Anterior* restaura), inputs sincronizados (`#HEX`, `H/S/B` ou `R/G/B`), paleta rapida de swatches do estudio, toggle flat de previa ao vivo no mosaico e reversao completa ao clicar em `Cancelar` ou pressionar `Escape`.
4. **Divulgacao Progressiva (`.info-btn` e Central `?`):**
   - Os botoes `.info-btn[data-info-topic]` permanecem ocultos em repouso (`opacity: 0`) e sao revelados suavemente em `:hover` / `:focus-within` do cabecalho da secao pai (`.prop-label-row`, `.panel-header`), mantendo a tela limpa sem perder acesso contextual ou por teclado.
   - A regra que ocultava `<kbd>` fora de menus DEVE ser corrigida: keycaps `<kbd>` aparecem nítidos em `#infoPopover` ("Atalhos e comandos"), `#dirtyGuardDialog`, menus `[role="menu"]` e tooltips `#uiTooltip`.
5. **Arquitetura CSS Unica (`style.css`):**
   - Proibido criar folhas CSS paralelas de patch/override (`core/ui_*_refinement.css`, `core/ui_compact_workspace.css`). Toda estilizacao vive em `style.css` organizada por secoes claras, sem `!important` estrutural, permitindo que os testes estaticos validem 100% da folha de estilos efetiva.

---

## 6. Checklist de 7 Portas para Novas Features (Alem do Plano)

Qualquer agente ou desenvolvedor que adicionar uma nova ferramenta, painel, controle, modal ou fluxo **apos a conclusao do plano V3** DEVE responder a estas 7 portas antes de escrever codigo:

1. **Superficie correta:** O recurso pertence a qual das 5 superficies Adobe (`#app-menubar`, `#top-control-bar` contextual, `#left-toolbar`, `#workspace-viewport`, `#utility-rail` flyout, `#right-dock` estatico, ou pagina `Biblioteca`)? Nunca duplique controles estaticos na Control Bar nem troque o `#right-dock` inteiro ao trocar de ferramenta no Mosaico.
2. **Economia textual:** E possivel expressar o controle apenas com icone + tooltip rico Adobe? Se exigir texto, cabe em 1 palavra / 1 letra dentro das zonas permitidas pelo Minimalismo Adobe, com `<= 64` caracteres?
3. **Icone limpo e unico:** O icone ja existe em `core/ui_format.js` com exatamente esse significado (sem colisao)? Se for novo, foi desenhado na grade `24x24` (`20x20` util, stroke-only `currentColor`) sem usar emojis, simbolos Unicode ou `<svg>` inline?
4. **Controles e ergonomia:** Todos os toggles usam switches/chips flat (zero checkbox nativo), bordas `1 px`, raios `3-4 px` e alvo clicavel `>= 24x24 px`?
5. **Contratos e invariantes preservados:** Os 60 IDs congelados (`tests/test_ui_control_registry.js`), a algebra $D_4$, os 85 tiles/31 familias, o schema v3 (`tiling_stripes_studio_v3_state`), `DocumentSnapshot` e a saida Spout continuam intactos?
6. **Responsividade e rolagem:** O layout permanece integro em `1920x1080`, `1440x900`, `1280x720` e `1093x614` (`1366x768 @ 125% DPI`), sem scroll global em `#right-dock`, sem cortar `#left-toolbar` e mantendo `#statusHoverInspector` visivel no rodape?
7. **Verificacao e memoria:** `node tests/run_all.js` passou 100% com saida `0`, a inspecao visual confirmou o resultado em navegador real, `README.md` / `docs/MANUAL_MANUTENCAO.md` / `docs/design/` foram atualizados e `scripts/sync_knowledge.ps1` sincronizou o Graphify?
