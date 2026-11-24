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

## Items Scheduled for Phase 2 (Full Editor)
- Rich text ProseMirror / TipTap integration with multi-paragraph formatting and lists.
- Full table editor with cell merge/split and Excel/CSV paste.
- Advanced smart snapping guides with element-to-element alignment lines.
- Shape connectors with magnetic anchor points.
- Image crop with aspect presets and filters.
- Master layouts and theme token inheritance.
- Command palette and full keyboard shortcut dialog.
