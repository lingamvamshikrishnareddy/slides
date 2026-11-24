# Architecture Decisions Record (ADR)

## ADR 0001: Monorepo Layout and Technology Stack
- **Status**: Accepted
- **Context**: Need a unified codebase for web, desktop, API, collab, and workers with strict typing and fast builds.
- **Decision**: Use pnpm workspaces with Turborepo, TypeScript strict mode across all packages, React 19 + Vite for the web frontend, and Node 22 for backend services.
- **Consequences**: Fast incremental builds, shared domain packages (`doc-model`, `commands`, `geometry`, `renderer`, `platform`), and no code duplication between web and desktop.

## ADR 0002: Yjs CRDT as Single Source of Truth
- **Status**: Accepted
- **Context**: Presentation editor requires undo/redo, offline capability, future real-time collaboration, and predictable transactions.
- **Decision**: All slide and deck state lives in a Yjs document. Changes must pass through pure command functions in `packages/commands` executing within a tagged Yjs transaction. Elements are stored in a `Y.Map` keyed by ID and ordered by fractional index keys (`fractional-indexing`) to prevent array-move conflicts.
- **Consequences**: Offline local-first by default, collaborative-ready, zero divergence, scoped undo/redo using `Y.UndoManager`. Ephemeral UI state lives in Zustand; document state never leaks into React or Zustand state.

## ADR 0003: DOM + SVG SlideRenderer on 960×540 pt Fixed Stage
- **Status**: Accepted
- **Context**: Need consistent typography, IME input, accessibility, crisp vector shapes, and uniform appearance between edit canvas, thumbnails, presentation view, and export.
- **Decision**: Slide stage is fixed at 960×540 pt (16:9). A pure `<SlideRenderer slide theme mode>` renders the elements using CSS transform scaling. Interactive handles, selection boxes, smart guides, and remote cursors exist exclusively in an overlay layer above the renderer.
- **Consequences**: Exact fidelity across thumbnail, editor, and presenter modes. Only the actively edited text element mounts a TipTap rich-text instance.
