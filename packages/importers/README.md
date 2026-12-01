# @deckforge/importers

Presentation import pipelines for Deckforge:
- **PPTX (`importPptxToDeck`)**: Parses ECMA-376 OOXML `.pptx` archives using `jszip` and `fast-xml-parser`, converting slides, theme colors/fonts, text, preset shapes, images, tables, and speaker notes into validated Deckforge `Deck` models with structured import warnings.
- **Deck (`importDeckZip`)**: Native lossless `.deck` project import re-exported from `@deckforge/doc-model`.
