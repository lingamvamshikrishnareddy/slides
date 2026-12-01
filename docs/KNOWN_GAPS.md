# Known Gaps & Deferred Items

This document tracks intentional deferrals across phases according to `docs/SPEC.md`.

## Delivered in Phase 0 & Phase 1
- **Document Model**: Zod schemas for Decks, Slides, Themes, Elements (Text, Shape: rect/ellipse/triangle/star/arrow, Image, Video) stored in Yjs with fractional-indexing.
- **Command Architecture**: Pure commands in tagged transactions with scoped `Y.UndoManager`.
- **SlideRenderer**: Fixed 960×540 pt stage with CSS transform scaling for edit, thumb, present, and export modes.
- **Canvas & Overlay**: Centered responsive canvas with auto-fit zoom, 8 resize handles, rotation stem/handle, dimensions badge, inline text editing, keyboard nudging, and Ctrl+D duplicate.
- **Office / PowerPoint Ribbon**:
  - `File`: New, Open .deck, Save .deck, Export JSON.
  - `Home`: Undo/Redo, New Slide, Text, Font size stepper, Bold/Italic/Underline, Text Align (Left/Center/Right), Color picker, Shapes, Duplicate, Delete.
  - `Insert`: New Slide, Text Box, Pictures (upload/data URL), Video (URL embed), Shapes picker, Table & Audio placeholders.
  - `Design`: Themes palette (Clean Light, Modern Navy, Minimal Warm, Forest Emerald), Background Color picker.
  - `Transitions`: Slide transitions (Fade, Push, Wipe), Apply to All Slides.
  - `View`: Fit to Screen, 50%, 100%, 150%, Zoom In/Out.
  - Contextual `Shape / Format` tab for selected elements.
- **Slideshow / Present Mode**: Full-window presentation view with keyboard navigation and slide counter.
- **File IO**: Client-side native `.deck` zip format (manifest, snapshot, and JSON mirror).

## Delivered in Phase 5 (Promoted Ahead of Phase 4)
- **Native PowerPoint Export (`.pptx`)**: ECMA-376 OOXML export via `@deckforge/exporters` (`pptxgenjs`) supporting 960×540 pt canvas, styled text & bullet/numbered lists, all 8 preset shapes, embedded PNG/JPEG/GIF images, tables with headers/striping/borders, freeform ink paths (`custGeom`), custom backgrounds, speaker notes, and hidden slides.
- **PowerPoint Import (`.pptx`)**: OOXML import via `@deckforge/importers` (`jszip` + `fast-xml-parser`) supporting themes, 16:9/4:3 scaling, text/lists, shapes, images, tables, groups, and speaker notes with structured compatibility warnings.
- **PDF & Image Archive Export**: Multi-page `.pdf` export (`jsPDF`) and `.png` zip export rendered directly via `<SlideRenderer mode="export" />`.
- **Known Scope Boundaries**:
  - Embedded `<video>` and `<audio>` elements export to `.pptx` as linked reference cards with an `ExportWarning` (binary video/audio streams are not downloaded/embedded offline).
  - External charts/SmartArt frames in imported `.pptx` files emit an `UNSUPPORTED_ELEMENT` warning (full ECharts integration is scheduled for Phase 7).

## Items Scheduled for Phase 2 (Full Editor)
- Rich text ProseMirror / TipTap integration with multi-paragraph formatting and lists.
- Full table editor with cell merge/split and Excel/CSV paste.
- Advanced smart snapping guides with element-to-element alignment lines.
- Shape connectors with magnetic anchor points.
- Image crop with aspect presets and filters.
- Master layouts and theme token inheritance.
- Command palette and full keyboard shortcut dialog.
