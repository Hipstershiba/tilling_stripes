# Regras e Invariantes do Tiling Stripes Studio

Este arquivo define as diretrizes arquiteturais, matemáticas e de engenharia que o agente DEVE seguir ao operar neste repositório.

---

## 1. Álgebra e Simetria D4
- O grupo diédrico $D_4$ consiste exclusivamente nas 8 isometrias do quadrado: `id`, `r90`, `r180`, `r270`, `mx`, `my`, `md`, `mad`.
- Em células com estabilizador não-trivial em `mandala_d4`, o tile atribuído DEVE ser invariante sob o estabilizador ($g(t) = t$) ou utilizar o Tile Vazio canônico (`#84`) como respiro geométrico.
- Os IDs canônicos dos 4 modos de simetria são: `mandala_d4`, `kaleidoscope`, `rotational_c4`, `bilateral_d2`. NUNCA utilize `kaleidoscope_permissive`.
- O catálogo de 85 tiles (IDs `0` a `84`) em 31 famílias é fechado sob $D_4$. O ID `#84` é sempre o Tile Nulo/Vazio.

---

## 2. Contrato Estrutural de UI (As Cinco Superfícies — Padrão Adobe Puro)
- Ordem do DOM e Flex Order:
  - `#left-toolbar` (order: 0) — Barra lateral esquerda em slots agrupados estilo Photoshop/Illustrator (micro-triângulo para sub-ferramentas), mantendo ferramentas (incluindo Borracha `E` visível), guias visuais e swatches FG/BG (`X`).
  - `#workspace-viewport` (order: 1) — Canvas sobre pasteboard `#141414` com pan 2D por CSS transforms (travado no centro quando o artboard cabe na tela e liberado apenas nos eixos que excedem o viewport), zoom, `#tileQuickStrip` no modo Peças e `#status-bar` inferior com `#statusHoverInspector` visível.
  - `#utility-rail` (order: 2) — Trilho de 40 px para ferramentas de documento com flyouts persistentes à esquerda (`#dock-history`, Peças permitidas, Documento, Variantes D4 `2x4` em Peças e atalho Biblioteca).
  - `#right-dock` (order: 3) — Painel estático de propriedades (não troca de conteúdo por ferramenta no Mosaico), recolhível para 40 px (`#btnToggleRightDock`), com `#dock-generator` fixo no topo e `#dock-export` fixo no rodapé.
- `#top-control-bar` (acima do corpo) é 100% contextual à ferramenta ativa (`Inspeção` com `#ctxInspect` de `Prancheta` e `Grade` em sincronia com `#panel-document`, `Pincel`, `Borracha`, `Carimbo`, `Girar`, `Espelhar`, `Preservar`, `Seleção` e ferramentas de Peças); controles estáticos de geração e exportação NÃO retornam para esta barra.
- NUNCA crie `#left-rail`, `#workspaceSwitcher` ou `#btnContextGenerator` (a ferramenta Inspecionar `toolInspect` é o contexto canônico de geração).
- O inventário de IDs congelados de controle é de exatamente 60 controles, conforme verificado por `tests/test_ui_control_registry.js`.

---

## 3. Persistência e Snapshots de Documento
- Chave canônica de localStorage: `tiling_stripes_studio_v3_state`. A chave legada v2 é aceita apenas para leitura e migração; não apague os saves antigos.
- Banco IndexedDB: `TilingStripesDB_v1` / store `studio_state`.
- Snapshots de undo entre gerações DEVEM utilizar `DocumentSnapshot.collectParams` e `DocumentSnapshot.attachDocument` para garantir que o desfazer restaure parâmetros e células sincronizadamente.
- As 8 funções puras de persistência (`isQuotaError`, `getMaxEditHistoryForMosaic`, `trimHistoryOnPush`, `migratePayloadHistories`, `buildMinimalEmergencyPayload`, `saveWithQuotaFallback`, `createSaveScheduler`, `validatePayloadVersion`) são contratos públicos e devem permanecer exportadas.

---

## 4. Atalhos Canônicos
- `V`: Inspecionar / Contexto de Geração
- `B`: Pincel | `E`: Borracha (Tile #84) | `R`: Girar | `S`: Carimbo (`C` captura) | `F`: Trava (`Shift+F` limpa)
- `H` ou `Espaço`: Pan | `Z`: Zoom | `1` / `Shift+1`: 100% centrado | `0`: Ajustar à janela
- `Q` / `Tab`: Ciclar escopos de simetria (1..6)
- `Ctrl+U`: Snap ao bloco | `Shift` (manter): Inverter snap momentâneo
- `Ctrl+Z` / `Ctrl+Shift+Z`: Desfazer e refazer edições e gerações

---

## 5. Saída Spout em Tempo Real
- O buffer Spout é renderizado offscreen em um `p5.Graphics` isolado no tamanho nativo do artboard (sem zoom, sem guias e sem hover ghosts).
- A transmissão via WebSocket local (`ws://127.0.0.1:8766`) usa `artifactSignature` para descartar quadros inalterados.
- Bridge Python em `tools/spout_bridge.py` publica no SpoutGL.

---

## 6. Suíte de Testes e Documentação
- Todas as 60+ suítes de teste em `tests/run_all.js` DEVEM passar com código de saída 0 antes de qualquer entrega ou commit.
- A documentação viva (`README.md`, `docs/MANUAL_MANUTENCAO.md`, `docs/design/`) DEVE ser mantida sincronizada com qualquer alteração de funcionalidade, assinaturas de funções, tokens visuais ou atalhos.
- `tests/test_docs_consistency.js` valida continuamente a integridade documental e deve permanecer verde.

---

## 7. Iconografia Vetorial Única & Tolerância Zero a Emojis (8º Invariante)
- Em hipótese alguma utilize emojis (`\p{Extended_Pictographic}`, `\p{Emoji_Presentation}`, blocos `U+1F000..U+1FAFF` e `U+2600..U+27BF`) como ícone ou enfeite em código, UI, scripts ou documentação viva.
- Não utilize símbolos Unicode como ícone de botão, menu ou badge de UI; todos os ícones devem ser renderizados a partir do registro único `core/ui_format.js` (`UiFormat.icon` / `data-icon-slot`), na grade `24x24` com espessura óptica escalada (`1.75` em `16 px`).
- É proibido manter `<svg>` manual, `mask: url("data:image/svg+xml...")` ou chevrons por borda CSS fora de `core/ui_format.js` (exceção: cursores `cursor: url(...)`).
- `tests/test_icon_system.js` impõe a política zero-emojis, unicidade semântica (sem colisões) e sincronização com `tools/icon_board.html`.

---

## 8. Design System Adobe Spectrum Darkest & Continuidade Pós-Plano
- A estética oficial segue a suíte **Adobe (Photoshop, Illustrator e Bridge)** no tema **Adobe Spectrum Darkest** com **Minimalismo Adobe** (zero frases explicativas na tela; ícones puros com tooltips ricos sem duplicação nativa; texto restrito a menus, abas de ambiente, títulos de 1 palavra e CTA `Gerar`; zero checkboxes nativos; folha CSS única `style.css`).
- Especificação completa, status da implementação V3 e **Checklist de 7 Portas** para futuras extensões residem em `docs/design/` e `.agents/skills/adobe-ui-design-system/SKILL.md`.
