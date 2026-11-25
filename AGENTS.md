# Workspace Tiling Stripes Studio

Use o Python local para todas as operações Graphify: `.\.venv\Scripts\python.exe -m graphify`.
O vault do Obsidian fica em `_local/obsidian_vault`; abra essa pasta como vault.
Após alterações, execute `scripts/sync_knowledge.ps1` para atualizar o AST e exportar as notas.
Notas pessoais devem ficar fora das notas geradas; `INICIO_WORKSPACE.md` é o ponto de entrada local.
Aplique `.agents/skills/tiling-invariants-gate/SKILL.md` e `.agents/skills/adobe-ui-design-system/SKILL.md` antes de entregar código.

## Documentação Canônica de Design e Continuidade

Toda alteração de experiência do usuário, layout, fluxo, iconografia, CSS ou novas funcionalidades DEVE consultar e respeitar [`docs/design/README.md`](docs/design/README.md):
- [`docs/design/DESIGN_SYSTEM_ADOBE_SPECTRUM.md`](docs/design/DESIGN_SYSTEM_ADOBE_SPECTRUM.md) — tokens Adobe Spectrum Darkest, Minimalismo Adobe, controles flat e **Checklist de 7 Portas** para evolução pós-plano.
- [`docs/design/FLUXOS_E_ARQUITETURA_UX.md`](docs/design/FLUXOS_E_ARQUITETURA_UX.md) — arquitetura das 5 superfícies (Padrão Adobe Puro), slots agrupados e jornadas integradas entre **Mosaico**, **Peças** e **Biblioteca**.
- [`docs/design/PLANO_EXECUCAO_SPECTRUM_V3.md`](docs/design/PLANO_EXECUCAO_SPECTRUM_V3.md) — quadro vivo de status das **Frentes 0–6** e protocolo de retomada entre conversas.
- [`docs/design/referencias/README.md`](docs/design/referencias/README.md) — 4 mockups aprovados e lista de ressalvas contra alucinações visuais de IA.

## Iconografia e Proibição Absoluta de Emojis (regra fixa — 8º Invariante)

- **Zero emojis em qualquer hipótese:** é terminantemente proibido usar emojis (`\p{Extended_Pictographic}`, `\p{Emoji_Presentation}`, blocos `U+1F000..U+1FAFF` e `U+2600..U+27BF`) como ícone ou marcador em HTML, JS, CSS, scripts ou documentação viva (`AGENTS.md`, `GEMINI.md`, `README.md`, `docs/README.md`, `docs/MANUAL_MANUTENCAO.md`, `docs/design/`, `.agents/skills/`).
- **Zero símbolos Unicode como ícone na UI:** botões, menus, badges e gatilhos não podem usar caracteres Unicode (`U+2713`, `U+2039..203A`, `U+2303`, `U+2304`, `U+25B2..25BC`, `U+22EE`, `U+2190..2199`, `U+21BA..21BB`, `U+2B21`, `+`/`-`/`x` tipográficos em ações) como ícone; todo ícone deve usar o registro vetorial único.
- **Fonte única vetorial:** todo ícone da interface nasce exclusivamente em `core/ui_format.js` (`UiFormat.icon` / `data-icon-slot`), com grade `24x24` (área útil `20x20`) e traço óptico escalado (`1.75` em `16 px`). É proibido escrever `<svg>` manual, `mask: url("data:image/svg+xml...")` ou chevrons por borda CSS fora de `core/ui_format.js` (exceção única: cursores `cursor: url(...)`).
- **Um nome = um significado:** reutilizar glifos para conceitos distintos (como `eye` para isolar, `copy` para abrir no editor ou `edit` para renomear/filtrar) é proibido; aliases intencionais devem ser declarados em `tests/test_icon_system.js`.

## Interface (regra fixa — Padrão Adobe Spectrum Darkest & Minimalismo Adobe)

- Referência visual direta: suíte **Adobe (Photoshop, Illustrator e Bridge)** no tema **Adobe Spectrum Darkest** (`#141414` pasteboard, `#1e1e1e`/`#262626` painéis, `#2e2e2e` controles, acento `#2680eb` reservado ao estado ativo e ao CTA `Gerar`).
- **Minimalismo textual extremo:** nenhum texto explicativo permanente na tela. Ferramentas, simetrias, escopos, transformações D4, guias, camadas, alinhamentos, Pathfinder e ações de cartão são **100% ícone puro** com tooltip rico Adobe (`Nome` + `<kbd>` + dica breve opcional, suspendendo o `title` nativo para evitar duplicidade). Campos numéricos usam ícone ou prefixo de 1 letra (`X`, `Y`, `L`, `A`, `°`, `M`, `P`). Texto visível fica restrito a menus superiores, abas de ambiente (`Mosaico`, `Peças`, `Biblioteca`), títulos de painel de 1 palavra e CTA `Gerar`.
- O detalhe explicativo fica atrás de `data-info-topic` (`INFO_TOPICS` em `ui_info.js`, com botão `i` discreto revelado no hover/foco do cabeçalho) ou da Central `?` (com `<kbd>` sempre visíveis). Avisos aparecem somente quando um estado bloqueia a ação; diálogos com `role="dialog"` podem explicar a decisão. `node tests/test_ui_microcopy.js` reprova rótulo estático acima de 64 caracteres e `node tests/test_icon_system.js` valida a política zero-emojis/registro único.
- Controles uniformes e folha CSS única: zero checkboxes nativos visíveis; alvos mínimos `>= 24x24 px`; manter todas as regras consolidadas em `style.css` (sem criar folhas CSS paralelas de override/patch). Revisões visuais devem verificar Mosaico, Peças e Biblioteca em `1920x1080`, `1440x900`, `1280x720` e `1093x614` (`125%` DPI), incluindo alinhamento, hierarquia, rolagem interna e `#statusHoverInspector`.

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

When the user types `/graphify`, use the installed graphify skill or instructions before doing anything else.

Rules:
- When graphify-out/graph.json exists, run `graphify query "<question>"` before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. Read raw files only for lines the graph or an earlier read already located. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- Dirty graphify-out/ files are expected after hooks or incremental updates; dirty graph files are not a reason to skip graphify. Only skip graphify if the task is about stale or incorrect graph output, or the user explicitly says not to use it.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
- A committed graphify-out/graph.json is rewritten whole on every build, so a large diff to it in a pull request is expected. Do not flag it as churn or suggest skipping the graph rebuild or its hooks.
