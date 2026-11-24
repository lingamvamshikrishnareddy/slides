# Known Gaps & Deferred Items

This document tracks intentional deferrals and known gaps across phases according to `docs/SPEC.md`.

## Phase 0 & Phase 1 Scope
- **Rich text formatting (TipTap full features, lists, tables, spellcheck)**: Deferred to Phase 2. Phase 1 provides basic editable and selectable text elements.
- **Complex shape library & Bézier pen tool**: Deferred to Phase 2. Phase 1 provides Rectangle and Ellipse shapes.
- **Connectors & smart guides**: Deferred to Phase 2. Phase 1 provides basic snapping and bounding-box transform handles.
- **Backend persistence & Hocuspocus CRDT server**: Deferred to Phases 3 and 4. Phase 1 uses in-browser Yjs with IndexedDB / local file download/upload (.deck zip format).
- **PPTX/PDF export workers**: BullMQ & Playwright worker export deferred to Phase 5. Phase 1 supports client-side `.deck` zip export and import.
- **Slideshow transitions & animations**: Deferred to Phase 6.
