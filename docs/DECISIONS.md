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

## ADR 0004: Phase 5 Promotion & Import/Export Dependencies
- **Status**: Accepted
- **Context**: Phase 5 (Import & Export) was promoted to immediate top priority ahead of Phase 4 (Real-Time Collaboration). Deckforge requires client-side, offline-capable native `.pptx` export, `.pptx` import, multi-page `.pdf` export, and `.png` zip export without requiring a backend worker.
- **Decision**:
  - Add `pptxgenjs` in `@deckforge/exporters` to generate standard ECMA-376 OOXML `.pptx` presentations cleanly across PowerPoint, Google Slides, and Apple Keynote.
  - Add `fast-xml-parser` in `@deckforge/importers` (per `docs/SPEC.md` §3.1) alongside `jszip` for controlled OOXML `.pptx` parsing.
  - Add `jspdf` and `html-to-image` in `@deckforge/exporters` so PDF and PNG zip exports capture the exact `<SlideRenderer mode="export" />` output into multi-page PDFs and image archives.
- **Consequences**: Users can immediately export and import industry-standard `.pptx` and `.pdf` files directly in the browser and desktop shells with zero backend dependency.

## ADR 0005: Client-Side PDF Ingestion (`pdfjs-dist`) and Grounded AI Presenter (`@deckforge/ai`)
- **Status**: Accepted
- **Context**: Users need to upload PDF, DOCX, Markdown, plain text, images, and PPTX files into Deckforge's Library and AI Voice Presenter directly in the browser (hosted statically on Vercel without a Python/LibreOffice backend).
- **Decision**:
  - Add `pdfjs-dist` to `@deckforge/importers` for client-side PDF page counting, text extraction, and high-DPI canvas page rendering.
  - Create `@deckforge/ai` with Zod schemas (`PresenterConfig`, `LibraryDocument`, `LiveSession`), 8 voice persona definitions, automatic topic/question/practice-quiz extraction, and a deterministic deck-grounded narration & Q&A retrieval engine (with optional user-supplied Gemini API key support).
- **Consequences**: Both AI Presentation Mode and Multi-Format Live Study/Class Mode run completely client-side with zero required backend or committed API secrets.
