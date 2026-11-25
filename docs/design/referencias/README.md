# Referencias Visuais Aprovadas — Adobe Spectrum Darkest (V3)

Estas quatro pranchas visuais foram aprovadas em **24/11/2026** como norte estetico e estrutural para a reforma da interface do **Tiling Stripes Studio**, tendo como referencia direta os aplicativos desktop da suite **Adobe (Photoshop, Illustrator e Bridge 2025-2026)** no tema **Adobe Spectrum Darkest**.

> **Regra de leitura:** As imagens abaixo definem **hierarquia visual, paleta de superficies, densidade, minimalismo textual, estilo iconografico monocromatico e organizacao das cinco superficies**. Pequenas inconsistencias visuais geradas por IA (descritas na secao de caveats abaixo) **NAO** devem ser copiadas para o codigo.

---

## Pranchas de Referencia

### 1. Ambiente Mosaico (`01_mosaico_adobe_spectrum.jpg`)

![Ambiente Mosaico Adobe Spectrum Darkest](01_mosaico_adobe_spectrum.jpg)

- **O que define:**
  - Barra superior limpa com menus desktop (`Arquivo`, `Editar`, `Objeto`, `Exibir`, `Ajuda`), abas de ambiente centradas (`Mosaico`, `Pecas`, `Biblioteca`) e `Undo/Redo` + indicador Spout discreto a direita.
  - `#top-control-bar` 100% contextual a ferramenta ativa (`Pincel [B]` exibido com tooltip rico Adobe sem tooltip nativo duplicado).
  - `#left-toolbar` compacta com Borracha (`E`) visivel, slots agrupados com micro-triangulo no canto inferior direito, guias e swatches sobrepostos FG/BG.
  - `#utility-rail` estreito (40 px) separando o pasteboard (`#141414`) do `#right-dock` (`#1e1e1e`).
  - `#right-dock` estrutural: `#dock-generator` fixo no topo (CTA azul `#2680eb` `Gerar`, `Seed`, controles flat de encaixe/variedade), abas `Simetria | Escopo` 100% icon-only, paleta `Pecas`, e `#dock-export` fixo no rodape.
  - Barra de status inferior (24 px) mantendo o inspetor de hover legivel ao lado das dimensoes e ajuda (`?`).

---

### 2. Ambiente Pecas (`02_pecas_editor_vetorial.jpg`)

![Ambiente Pecas Editor Vetorial Illustrator](02_pecas_editor_vetorial.jpg)

- **O que define:**
  - `#top-control-bar` vetorial estilo Illustrator: identidade da ferramenta, alinhamento/distribuicao, Pathfinder booleano, Snap visivel, seletor de divisao de grade (`1/6`) com borda e chevron, e chips flat de preenchimento/traco.
  - `#left-toolbar` com slots agrupados (`Caneta/Curvar` em flyout lateral, `Formas`), e `Mao`/`Zoom` pareados na mesma linha.
  - **Quick Tile Filmstrip (`#tileQuickStrip`)** integrado na base do viewport para trocar de peca, criar (`+`), duplicar e renomear inline sem sair do editor vetorial.
  - Dock direito com paineis `Forma` (prefixos de 1 letra `X, Y, L, A, °`) e `Camadas` (drag-grip, olho, cadeado, acoes compactas no rodape) + acao discreta de aplicar/usar no mosaico.

---

### 3. Ambiente Biblioteca (`03_biblioteca_adobe_bridge.jpg`)

![Ambiente Biblioteca Adobe Bridge](03_biblioteca_adobe_bridge.jpg)

- **O que define:**
  - Barra superior da Biblioteca com busca, filtros iconicos (incluindo *Ativas no Mosaico*), `+ Nova`, **`Importar SVG`** direto, JSON e slider de tamanho de miniatura.
  - Sidebar esquerda **`Conjuntos`** estilo Adobe Bridge com contagem e switch flat **Ativo no Mosaico** sincronizado com as familias permitidas do gerador.
  - Grade de cartoes serena em repouso: apenas miniatura, identificador curto e ponto azul discreto (`6 px`) quando ativa no gerador; barra de acoes (`Editar`, `Duplicar`, `Ativo no Mosaico`, `Renomear`, `Excluir`) revelada apenas no hover/selecao.
  - Inspetor direito com previa ampliada + **previa continua 2x2 D4** logo abaixo + metadados + CTA azul `Editar`.

---

### 4. Design System & Overlays (`04_design_system_overlays.jpg`)

![Design System e Overlays Adobe](04_design_system_overlays.jpg)

- **O que define:**
  - Modal **Color Picker 2D HSB** centralizado estilo Photoshop: area 2D S/B, barra vertical Hue, campos HEX/RGB/HSB, swatches rapidos, toggle flat de previa ao vivo com reversao ao cancelar.
  - **Tooltips Ricos Adobe**: titulo, `<kbd>` alinhado a direita e subtitulo opcional de 1 linha; icone `i` revelado suavemente apenas no hover/foco do cabecalho da secao.
  - **Central de Atalhos (`?`)** com todos os `<kbd>` visiveis e legiveis no estilo keycap.
  - **Sistema Vetorial Unico**: icones lineares monocromaticos uniformes e controles 100% flat (zero checkboxes nativos do navegador).

---

## Alucinações Visuais de IA que NÃO Devem Ser Copiadas no Codigo

1. **Em `01_mosaico_adobe_spectrum.jpg`:**
   - Os icones internos exatos do painel `Simetria` e da barra esquerda no mockup sao ilustrativos; na implementacao real, usar exclusivamente os **4 modos canonicos** (`mandala_d4`, `kaleidoscope`, `rotational_c4`, `bilateral_d2`), os **6 escopos canonicos** (`1..6`), os **60 IDs congelados** e os **glifos exatos registrados em `core/ui_format.js`**.
   - As opcoes de `#ctxPaint` na Control Bar devem incluir o controle real de dimensoes `L x A` (`#topBrushRows` / `#topBrushCols`), `#brushRatioLock`, `#btnToggleBrushSnap`, `#btnOpenBrushPreview` e transformacoes D4, sem perder nenhum ID existente.

2. **Em `02_pecas_editor_vetorial.jpg`:**
   - **Posicao e grade do flyout D4:** o mockup desenhou o painel `D4` no lado esquerdo do pasteboard em grade `3x3`. Na implementacao real, `#piecesVariantsFlyout` (`#panel-tile-d4-live`) abre **a esquerda do `#utility-rail` direito** em grade **`2x4` (8 variantes D4)** com botao vetorial `close`.
   - **Selecao unica de ferramenta:** o mockup acendeu duas ferramentas simultaneamente (`Pen` e `Line`). Na implementacao real, apenas **uma** ferramenta fica ativa por vez em `#left-toolbar`.
   - **Painel `Forma`:** o mockup repetiu dois campos de angulo e inseriu um switch solto acima do traco. Na implementacao real, ha apenas **um campo de rotacao (`°`)** e os chips flat de `Preencher` / `Traco`.
   - **Filmstrip:** `#tileQuickStrip` exibe as familias reais do conjunto ativo (nao limitado a 7 miniaturas fixas).

3. **Em `03_biblioteca_adobe_bridge.jpg`:**
   - **Numeracao dos cartoes:** o mockup repetiu o rotulo `#08` em dois cartoes vizinhos (`col 3` e `col 4` da segunda linha). Na implementacao real, cada cartao exibe o ID/nome real unico da respectiva familia do `TileRegistry`.
   - **Icones do 4o filtro:** usar o glifo canonico definido em `core/ui_format.js` (sem micro-numeros ilegíveis dentro de icones 16 px).

4. **Em `04_design_system_overlays.jpg`:**
   - **Texto e ortografia:** o titulo do Color Picker e **`Cor`** (nao `"Car"`), e os rotulos do tooltip/cabecalho sao **`Simetria`** e **`eixos`** (nao `"Slmetria"` / `"elxos"`).
   - **Swatch comparativo:** implementar o bloco dividido **`Anterior / Nova`** (onde clicar em *Anterior* restaura a cor original antes do `Aplicar`), e nao apenas uma caixa isolada.
   - **Matriz de icones:** o catalogo real e gerado dinamicamente por `UiFormat.iconNames()` em `tools/icon_board.html`, mantendo 100% de paridade com `core/ui_format.js`.
