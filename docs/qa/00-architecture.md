# Architecture & Risk Assessment: Deckforge (Phase 0 Discovery)

**Date**: 2026-11-25  
**Auditor**: Senior QA Engineer & Staff Software Engineer  
**Branch**: `qa/slides-bug-hunt-2026-11-25`  
**Repository**: `deckforge-monorepo` (Turborepo + pnpm)  

---

## 1. System Overview & Context

| Architecture Layer | Technology / Implementation | Observations & Status |
| :--- | :--- | :--- |
| **Monorepo & Build** | Turborepo, pnpm workspaces, TypeScript strict | Clean workspace layout across `packages/*` and `apps/*`. |
| **Rendering Engine** | DOM + SVG inside `<SlideRenderer>` on a fixed 960×540 pt stage | Uses CSS `transform: scale(zoom)` for resolution-independent scaling. |
| **Coordinate System** | Points (1/72 inch). Standard 16:9 (960×540 pt). | Sub-pixel accurate coordinate system; snap guides at centers and edges. |
| **Document State** | Yjs CRDT (`Y.Doc`, `Y.Map`, `Y.Array`) via `@deckforge/doc-model` | Single source of truth. UI does NOT own document state. |
| **UI Ephemeral State** | Zustand (`useEditorUIStore`) in `@deckforge/app` | Tracks active tool, selection (`selectedElementIds`), zoom, pan, notes pane. |
| **Command Architecture** | Typed commands in `@deckforge/commands` | Pure functions executed inside tagged Yjs transactions with `Y.UndoManager`. |
| **Text Editing** | Inline editable textarea inside selection overlay | Phase 1 inline editing; full ProseMirror / TipTap integration scheduled for Phase 2. |
| **Persistence & File IO** | Native `.deck` zip format (manifest + Yjs binary snapshot + JSON mirror) | Client-side lossless zip generation using `jszip`. JSON export and PDF print export. |
| **PPTX Import / Export** | **Scheduled for Phase 5** (Not yet implemented in Phase 0/1) | Native PPTX OOXML generation is not present in Phase 1; only `.deck` zip, JSON, and print PDF are active. |
| **AI Integration** | **Scheduled for Phase 9** (Not yet implemented in Phase 0/1) | Real Gemini API calls are not yet wired up; Designer layout transformations are currently deterministic layout presets. |
| **Collaboration** | CRDT foundation in Yjs; Hocuspocus server scheduled for Phase 4 | Offline-first architecture with Yjs maps ready for websocket synchronization. |

---

## 2. Element & Slide Data Models

### 2.1 Slide Element Types (`@deckforge/doc-model/src/schema/element.ts`)
- **`text`**: content, fontSize, fontFamily, color, bold, italic, underline, strikethrough, align, verticalAlign, backgroundColor.
- **`shape`**: shapeType (`rect`, `ellipse`, `triangle`, `star`, `arrow`, `diamond`, `hexagon`, `callout`), fill, stroke, strokeWidth, cornerRadius.
- **`image`**: src (Data URL or web URL), fit (`contain`, `cover`, `fill`), borderRadius, borderColor, borderWidth.
- **`video`**: src, autoplay, loop, controls.
- **`table`**: rows, cols, data (`string[][]`), headerRow, striped, borderColor, headerBg, headerColor.
- **`audio`**: src, autoplay, loop, controls.
- **`path`**: d (SVG path data), stroke, strokeWidth, strokeLinecap, strokeLinejoin (supports Draw pen & highlighter).

### 2.2 Slide Model (`@deckforge/doc-model/src/schema/slide.ts`)
- `id`, `name`, `background`, `elements` (`Record<string, SlideElement>`), `notes` (speaker notes string), `hidden` (boolean), `transition` (`none`, `fade`, `push`, `wipe`, `morph`, `zoom`), `transitionDuration` (seconds).

---

## 3. Top 10 Riskiest Modules

1. **`packages/app/src/editor/overlay/OverlayLayer.tsx` (Interaction & Drag State Machine)**
   - *Risk*: High complexity managing resize handles (8 directions), rotation stem, marquee selection, freehand drawing, and inline text editing. If pointer events or capture leak, the editor becomes unresponsive.
2. **`packages/commands/src/context.ts` (Command Execution & UndoManager Scoping)**
   - *Risk*: If any command executes repeatedly inside continuous pointermove/drag loops, it pollutes the undo stack with hundreds of micro-transactions.
3. **`packages/app/src/editor/filmstrip/Filmstrip.tsx` (Slide List & Virtualization)**
   - *Risk*: When decks exceed 20+ slides (or up to 200–500 slides as requested), rendering all slide thumbnails simultaneously without virtualization will exhaust DOM memory and degrade frame rates.
4. **`packages/doc-model/src/yjs/fractional.ts` (Z-Index Fractional Indexing)**
   - *Risk*: Repeated element reordering or rapid additions can cause string length unbounded growth or string ordering collisions under extreme concurrency.
5. **`packages/renderer/src/SlideRenderer.tsx` (Single Visual Truth)**
   - *Risk*: CSS transforms (`scale`, `translate`, `rotate`) must remain mathematically identical between the live canvas, presenter view, filmstrip thumbnails, and export renders.
6. **`packages/doc-model/src/io/deckFile.ts` (Zip Serialization / Deserialization)**
   - *Risk*: Large decks containing embedded image data URLs can cause `JSZip` memory bloat or zip-bomb/DoS vulnerabilities if untrusted `.deck` files are uploaded.
7. **`packages/app/src/editor/canvas/Canvas.tsx` (Global Keyboard Shortcuts & Focus Management)**
   - *Risk*: Global window keydown listeners can intercept keystrokes while users type in modal inputs or text boxes, or fail to fire if canvas div loses focus.
8. **`packages/geometry/src/handles.ts` & `snapping.ts` (Geometry & Transform Calculations)**
   - *Risk*: Aspect-ratio locking during rotated element resize can produce `NaN` or inverted negative dimensions if division-by-zero is unhandled.
9. **`packages/app/src/editor/toolbar/Toolbar.tsx` (Ribbon Action Bus)**
   - *Risk*: Monolithic component managing all ribbon tabs. Modals and dropdowns must properly close and avoid memory leaks from event listeners.
10. **`packages/platform/src/web.ts` (Platform File IO & Clipboard)**
    - *Risk*: Asynchronous clipboard access can throw permission errors in strict browser environments (e.g. Safari, non-HTTPS).

---

## 4. Baseline Quality Metrics (Phase 0 Discovery)

- **TypeScript Compilation**: `pnpm typecheck` -> **Clean (0 errors, 11 packages)**.
- **Production Build**: `pnpm build` -> **Successful (14.6s, 11 packages in scope)**.
- **Unit Test Suites**: `pnpm test` -> **8 suites passed, 15/15 tests green (100% pass rate)**.
- **Dev Server Status**: Active on `http://localhost:3000` (`Vite v6.4.6`).
