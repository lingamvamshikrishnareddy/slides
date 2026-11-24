---
description: Core architectural principles and non-negotiable rules for Deckforge
activation: always_on
---

# Deckforge Architecture Rules

## Non-Negotiable Principles
1. **TypeScript strict everywhere**: pnpm workspaces + Turborepo monorepo with the exact folder layout in `docs/SPEC.md` section 4.
2. **One source of truth**: A versioned, Zod-validated document model stored in a Yjs document. The UI never mutates it directly. Every change goes through a typed command in `packages/commands`, which also powers undo/redo, keyboard shortcuts, the command palette, collaboration, and AI actions.
3. **One renderer** (`packages/renderer`): Draws slides for the edit canvas, filmstrip thumbnails, slideshow, presenter view, and PDF/PNG export. What the user sees is what they present and export.
4. **Local-first**: The editor must work fully offline. Cloud sync, sharing, and real-time collaboration are layers on top.
5. **Web and desktop share `packages/app`**: Platform differences live only behind adapters in `packages/platform`.
6. **Keyboard-first, WCAG 2.2 AA, i18n and RTL ready from day one**: Dark mode and light mode.
7. **Use only open-licensed fonts, icons, and templates**: Do not copy Microsoft or Google assets, names, or UI artwork.
8. **Never fake a feature**: If something cannot be completed, record it in `docs/KNOWN_GAPS.md` with the reason.

## Units and Document Model Rules
- Units are **points (1/72 inch)**. Default slide is 960×540 pt (16:9). Also support 4:3, A4, letter, and custom sizes. Convert at the OOXML boundary only (1 pt = 12 700 EMU).
- Hierarchy: Deck → theme, masters, layouts, sections, slides, assets, fonts → Slide → background, layoutId, elements (ordered by fractional-index key), notes (rich text), transition, animations, hidden flag.
- Element types: text, shape, image, video, audio, table, chart, line/connector, freeform path, group, equation (KaTeX), code block, embed (web content).
- Every element has: `id`, `name`, `x`, `y`, `w`, `h`, `rotation`, `flipX`, `flipY`, `opacity`, `locked`, `hidden`, `altText`, optional placeholder binding (`type` + `index`), and style references to theme tokens.
- Yjs mapping: deck `Y.Map`; `slideOrder` `Y.Array` of ids; slides `Y.Map` of slide `Y.Maps`; elements as `Y.Map` keyed by id with a fractional-index z string; text bodies as `Y.XmlFragment`.
- Schema is versioned with `schemaVersion` and migrations in `packages/doc-model/src/migrations`. Old files must always open.
- Native file format `.deck` is a zip containing `manifest.json`, a Yjs snapshot, a JSON mirror for tooling, and `assets/`.

## Commands and History Rules
- A command is a pure function `(ctx, args) => void` that runs inside one Yjs transaction tagged with an origin.
- Undo/redo uses `Y.UndoManager` scoped to the local user's origin so collaborators never undo each other's work.
- The same commands are called by menus, shortcuts, command palette, drag handles, macros, and AI.
