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

## Delivered in AI Presenter & Multi-Format Library Suite
- **Grounded AI Presenter & Voice Room (`@deckforge/ai`, `@deckforge/app`)**:
  - Presentations Hub with `.pptx` drag-and-drop (up to 200 MB), cover slide previews via `<SlideRenderer mode="thumb" />`, and 8 configurable voice personas (`Aoede`, `Kore`, `Leda`, `Charon`, `Orus`, `Puck`, `Fenrir`, `Zephyr`), 4 tones, 2 delivery styles (`Conversation` vs `Keynote`), and 2 speaking paces (`Calm` vs `Normal`).
  - Full-Screen Live Voice Presenter / Class Room with synchronized live captions (`S` / `M` / `L`), Web Speech API TTS + `SpeechRecognition` barge-in, one-tap comprehension chips (`I understood`, `Explain again`, `Example please`), inline text Q&A, and session `Activity` logging.
  - Multi-Format Study Library supporting `.pdf` (`pdfjs-dist`), `.docx`, `.pptx`, `.md`, `.txt`, pasted text, and image batches (up to 20 files / 25 MB), with automatic topic & question extraction, multi-tab Document Reader with zoom, grounded `Practice` quiz, `Progress` dashboard, and shareable links.
- **Known Scope Boundaries**:
  - Voice narration and Q&A run offline via Web Speech API + deterministic deck-grounded retrieval by default (with optional client-side BYOK Gemini enhancement). Cloud WebRTC audio streaming and cross-device database sharing for large media decks remain deferred until the Phase 3 backend (`apps/api` + Postgres) is built.

## Items Scheduled for Phase 2 (Full Editor)
- Rich text ProseMirror / TipTap integration with multi-paragraph formatting and lists.
- Full table editor with cell merge/split and Excel/CSV paste.
- Advanced smart snapping guides with element-to-element alignment lines.
- Shape connectors with magnetic anchor points.
- Image crop with aspect presets and filters.
- Master layouts and theme token inheritance.
- Command palette and full keyboard shortcut dialog.
