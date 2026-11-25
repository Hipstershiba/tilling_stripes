---
name: adobe-ui-design-system
description: >-
  Use this skill whenever designing, refactoring, or adding any UI surface, CSS rule, icon, tooltip, modal, tool slot, tile editor panel, or library workflow in Tiling Stripes Studio. Enforces the Adobe Spectrum Darkest design system, minimalismo textual (icon-first), 5-surface Adobe Pure hierarchy, zero emojis/Unicode UI icons rule (8th Invariant), and continuity rules for both the V3 overhaul and post-plan features.
---

# Adobe UI Design System — Tiling Stripes Studio

This skill governs all visual, ergonomic, UX, and iconography decisions for **Tiling Stripes Studio**, aligned to the **Adobe Photoshop / Illustrator / Bridge (2025-2026)** desktop suite in **Adobe Spectrum Darkest**.

---

## 1. Authoritative Documentation Map

Always read the canonical source files in `docs/design/` before modifying UI/UX:
1. [docs/design/README.md](../../../docs/design/README.md) — Index, current V2 vs. V3 target distinction, and reading order.
2. [docs/design/DESIGN_SYSTEM_ADOBE_SPECTRUM.md](../../../docs/design/DESIGN_SYSTEM_ADOBE_SPECTRUM.md) — Tokens (`:root`), typography, unified flat controls, rich Adobe tooltips, 2D HSB Color Picker, 8th Invariant (Zero Emojis + Single Vector Registry), and **7-Gate Checklist**.
3. [docs/design/FLUXOS_E_ARQUITETURA_UX.md](../../../docs/design/FLUXOS_E_ARQUITETURA_UX.md) — 5-Surface Adobe Pure geography, Tool Group Flyouts, contextual menus, and end-to-end journeys for **Mosaico**, **Pecas**, and **Biblioteca**.
4. [docs/design/PLANO_EXECUCAO_SPECTRUM_V3.md](../../../docs/design/PLANO_EXECUCAO_SPECTRUM_V3.md) — Live status board (Frentes 0-6), audited baseline file:line map, and session resumption protocol.
5. [docs/design/referencias/README.md](../../../docs/design/referencias/README.md) — The 4 approved visual mockups + explicit list of AI mockup hallucinations that MUST NOT be copied into code (e.g., D4 flyout is `2x4` on the right utility rail, never `3x3` on the left; only one tool active at a time; single rotation field in `Forma`; modal title is `Cor` with split Anterior/Nova swatch).

Also apply `.agents/skills/tiling-invariants-gate/SKILL.md` before finishing any task.

---

## 2. The 7 Approved UX/UI Decisions (Locked Baseline)

1. **Padrão Adobe Puro (`#top-control-bar` vs `#right-dock`):** `#top-control-bar` is 100% contextual to the active tool (including Brush/Eraser/Stamp controls `#ctxPaint`); `#dock-generator` stays fixed at top of `#right-dock` and `#dock-export` at its footer.
2. **Grouped Tool Slots (`#left-toolbar`):** Sub-variants share slots with a bottom-right micro-triangle flyout (`core/ui_tool_flyouts.js`), keeping all `<button id>` nodes in the DOM and `#toolEraser` (`E`) directly visible.
3. **Minimalismo Adobe (Minimum Text):** Zero text on tools, symmetry cards, edit scopes, D4 actions, guides, alignments, Pathfinder booleans, layer icons, palette actions, or idle library cards; numeric prefixes use 1 letter (`X`, `Y`, `L`, `A`, `°`, `M`, `P`); visible text stays only on top menus, workspace tabs (`Mosaico` / `Pecas` / `Biblioteca`), 1-word panel titles, and primary CTA `Gerar`. Never put permanent explanatory sentences on screen.
4. **3 Integrated Environments:** `Mosaico` + `Pecas` (with inline `#tileQuickStrip` filmstrip for instant switch/create/duplicate/rename) + `Biblioteca` (Adobe Bridge aesthetic, `0 ms` click selection, hover-only card actions, `Importar SVG` button, `2x2` D4 preview, and *Ativo no Mosaico* toggles synced with the Mosaic generator).
5. **Adobe Spectrum Darkest:** `#141414` pasteboard, `#1e1e1e`/`#262626` panels, `#2e2e2e` controls, flat `1 px` borders (`#343434`), `3-4 px` radii, Adobe blue `#2680eb` / `#378ef0` reserved strictly for active tool/selection/switches/primary CTA, **zero native browser checkboxes**, and single consolidated `style.css` (no parallel patch stylesheets).
6. **Clean Progressive Disclosure:** Rich Adobe tooltips (`Nome` + `<kbd>` + brief optional hint) while suspending native `title` (`data-suspended-title`) to prevent duplicate browser tooltips; `.info-btn` revealed subtly on section header `:hover` / `:focus-within`; central `?` help popover with all `<kbd>` visible.
7. **8th Invariant — Tolerância Zero Total (Zero Emojis + Vector Registry Only):**
   - ZERO emojis (`\p{Extended_Pictographic}`, `\p{Emoji_Presentation}`, `U+1F000..U+1FAFF`, `U+2600..U+27BF`) in UI, JS, CSS, scripts, or living documentation.
   - ZERO Unicode symbols used as UI icons (checkmarks, chevrons, arrows, drag grips, `+`/`-`/`x` action symbols).
   - ZERO hand-written `<svg>` or CSS `mask: url("data:image/svg+xml...")` or CSS-border chevrons outside `core/ui_format.js` (except mouse pointer cursors `cursor: url(...)`).
   - All icons come from `UiFormat.icon()` / `data-icon-slot` (`24x24` viewBox, `20x20` live area, optical stroke `1.75` at `16 px`), one name = one meaning (never reuse `eye` for isolate, `copy` for openInStudio, or `edit` for rename/user).

---

## 3. 7-Gate Checklist for Any Feature Beyond the Plan

Before implementing any new tool, panel, button, or workflow after the V3 overhaul:
1. **Surface placement:** Which of the 5 Adobe surfaces owns this control without bloating `#top-control-bar` or turning `#right-dock` into a scrolling column?
2. **Text budget:** Can it be 100% icon-only + rich Adobe tooltip? If text is strictly required, does it stay under 64 chars and strictly follow Minimalismo Adobe?
3. **Icon integrity:** Does an unambiguous glyph exist in `core/ui_format.js`? If adding one, does it pass `24x24` stroke geometry, semantic uniqueness, and `tools/icon_board.html` sync with zero emojis/Unicode glyphs?
4. **Control uniformity:** Does it use flat Spectrum tokens, `>= 24x24 px` click targets, and custom flat toggles/chips (no native checkboxes)?
5. **Core contracts:** Are the 60 frozen control IDs (`tests/test_ui_control_registry.js`), $D_4$ algebra, 85 built-in tiles, persistence schema v3, and Spout output preserved?
6. **Viewport resilience:** Tested across `1920x1080`, `1440x900`, `1280x720`, and `1093x614` (`1366x768 @ 125% DPI`) with visible `#statusHoverInspector` and no clipped `#left-toolbar`?
7. **Quality & Knowledge sync:** Does `node tests/run_all.js` exit `0`, visual verification pass, living docs stay updated, and `scripts/sync_knowledge.ps1` run?
