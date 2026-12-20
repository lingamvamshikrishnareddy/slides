# @deckforge/ai

Grounded AI Presenter, Voice Persona, Topic/Question Extraction, and Live Session analytics engine for Deckforge:
- Zod-validated schemas for `PresenterConfig`, `DocumentPage`, `LibraryDocument`, `LiveSession`, and `PracticeQuestion`
- 8 distinct AI voice personas (`aoede`, `kore`, `leda`, `charon`, `orus`, `puck`, `fenrir`, `zephyr`) with tone, delivery style (`conversation` vs `keynote`), and pace (`calm` vs `normal`)
- Deterministic deck/document-grounded narration & TF-IDF Q&A retrieval (works 100% offline, with optional BYOK Gemini enhancement)
- Automatic topic outline, flashcard Q&A, and interactive practice quiz generation
