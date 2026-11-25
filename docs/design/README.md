# Design System, Arquitetura UX e Plano Ativo — Tiling Stripes Studio

Este diretorio (`docs/design/`) e a **fonte canonica de verdade** para experiencia do usuario (UX), interface visual (UI), iconografia, minimalismo textual e evolucao continua do **Tiling Stripes Studio**.

Qualquer agente, sessao ou conversa que iniciar trabalho de interface, fluxos de uso, novos controles, icones, CSS ou implementacao do redesign **Adobe Spectrum Darkest (V3)** deve ler esta pasta antes de editar qualquer codigo.

---

## Ordem Recomendada de Leitura

| Ordem | Documento | Quando ler |
|---|---|---|
| 1 | [DESIGN_SYSTEM_ADOBE_SPECTRUM.md](DESIGN_SYSTEM_ADOBE_SPECTRUM.md) | Sempre que criar ou alterar qualquer elemento visual, CSS, controle, modal, tooltip ou icone (inclui o **8o Invariante: Zero Emojis** e o **Checklist de 7 Portas** para evolucao pos-plano). |
| 2 | [FLUXOS_E_ARQUITETURA_UX.md](FLUXOS_E_ARQUITETURA_UX.md) | Sempre que alterar navegacao, ferramentas, Control Bar, barra esquerda, Utility Rail, Dock direito ou jornadas entre **Mosaico**, **Pecas** e **Biblioteca**. |
| 3 | [PLANO_EXECUCAO_SPECTRUM_V3.md](PLANO_EXECUCAO_SPECTRUM_V3.md) | Para retomar a execucao das **Frentes 1 a 6** da reforma Adobe Spectrum Darkest, consultar o quadro de status atual, bugs auditados e criterios de aceite. |
| 4 | [referencias/README.md](referencias/README.md) | Para inspecionar as 4 pranchas visuais aprovadas e a lista explicita de alucinacoes visuais de IA que nao devem ser copiadas. |

Complementarmente, leia as skills de workspace:
- `.agents/skills/adobe-ui-design-system/SKILL.md` — resumo operacional do Design System e regra de continuidade.
- `.agents/skills/tiling-invariants-gate/SKILL.md` — os 8 Invariantes obrigatorios pre-entrega (`node tests/run_all.js`).

---

## Estado Implementado vs. Regras Permanentes

Para evitar conflitos entre decisoes historicas e a arquitetura atual, mantenha esta distincao clara:

1. **Estado Atual Implementado (Adobe Spectrum Darkest V3 — Frentes 0–6 Concluidas):**
   - Usa uma **folha CSS unica consolidada (`style.css`)** (as 5 folhas CSS de patch foram removidas na Frente 2).
   - Possui registro vetorial unico em `core/ui_format.js`, **60 IDs congelados** validados por `tests/test_ui_control_registry.js` e **60 suites automatizadas** passando em `tests/run_all.js`.
   - Implementa o **Padrao Adobe Puro** nas 5 superficies (`core/ui_tool_flyouts.js`, `#toolEraser` visivel, `#ctxPaint` no topo, `#dock-generator`/`#dock-export` no `#right-dock`), overlays Adobe (`core/ui_color_picker.js` centralizado 2D HSB + tooltips ricos em `ui_info.js` sem `title` duplicado) e fluxos integrados em **Pecas** (`#tileQuickStrip`, popover D4 `2x4`) e **Biblioteca** (Adobe Bridge, 0 ms click, switches *Ativo no Mosaico*, previa `2x2` D4).
   - Consulte [`PLANO_EXECUCAO_SPECTRUM_V3.md`](PLANO_EXECUCAO_SPECTRUM_V3.md) para o quadro de status e auditoria completa das Frentes 0 a 6.

2. **Regras Permanentes (Valem Agora e Alem do Plano):**
   - Os **8 Invariantes do Projeto** (`AGENTS.md`, `GEMINI.md`, `tiling-invariants-gate`).
   - **Tolerancia Zero a Emojis** (`\p{Extended_Pictographic}`, `\p{Emoji_Presentation}`) e a simbolos Unicode usados como icone de UI.
   - **Registro Unico Vetorial** (`core/ui_format.js`), **Minimalismo Adobe**, **Padrao Adobe Puro** nas 5 superficies e **Checklist de 7 Portas** para qualquer funcionalidade nova futura.

---

## Relacao com Documentos Historicos (`docs/ux/`)

Os arquivos anteriores em [`../ux/`](../ux/) (outubro/2026: `AUDITORIA_UX_2026-10-27.md`, `PLANO_IMPLEMENTACAO_UI_UX.md`, `REVISAO_VISUAL_2026-10-28.md`, `REVISAO_ICONES_2026-10-29.md`, etc.) sao **acervo historico** preservado para rastreabilidade das decisoes anteriores (como a origem solida do glifo `pen` e o grupo de alias `flipX/mirror/symmetry`). Em caso de divergencia de layout, tokens, hierarquia ou microcopy, **`docs/design/` sempre prevalece**.
