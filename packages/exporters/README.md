# @deckforge/exporters

Native presentation export pipelines for Deckforge:
- **PPTX (`exportDeckToPptx`)**: Standard ECMA-376 OOXML PowerPoint export via `pptxgenjs` with full mapping for text, shapes, tables, images, paths, backgrounds, themes, and speaker notes.
- **PDF (`exportDeckToPdf`)**: Multi-page PDF export matching exact slide dimensions (960x540 pt landscape).
- **Images (`exportDeckToPngZip`)**: High-DPI PNG slide archive (.zip) packaged via JSZip.
- **Deck (`exportDeckZip`)**: Native lossless `.deck` project export re-exported from `@deckforge/doc-model`.
