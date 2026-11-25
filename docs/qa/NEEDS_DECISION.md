# Architectural & Product Decisions Log (`docs/qa/NEEDS_DECISION.md`)

This log records major architectural or product-level decisions that require stakeholder approval per Ground Rule 6.

---

### DECISION-001: PPTX OOXML Export Timeline & Architecture
- **Context**: The user asked: *"is export or download ppt working after 20 slides?"*
- **Current Status**: Deckforge is currently completing Phase 1 of its 10-phase roadmap (`docs/PHASES.md`). Native PPTX (PowerPoint OOXML) export is scheduled for **Phase 5 (Import and export)**.
- **Current Functionality**: Decks with 20, 50, or 200+ slides can be saved and loaded losslessly using Deckforge's native `.deck` zip format (which bundles the Yjs binary snapshot and JSON mirror), exported as JSON, or exported to print-ready PDF via `window.print()`.
- **Options for PPTX Export**:
  1. *Option A (Scheduled Phase 5)*: Implement custom OOXML packager with JSZip mapping Deckforge document model to ECMA-376 PPTX parts.
  2. *Option B (Immediate interim helper)*: Introduce `pptxgenjs` in the web client as an interim bridge for basic slides export.
- **Recommendation**: Proceed with Option A in Phase 5 according to `docs/SPEC.md` to ensure full fidelity for all shape geometries and theme tokens.

---

### DECISION-002: AI Integration Architecture & Provider Scope
- **Context**: The user asked: *"and ai integration is it working?"*
- **Current Status**: AI integration (Gemini gateway, deck generation, tone rewrite, Designer AI suggestions) is scheduled for **Phase 9 (AI)**.
- **Current Functionality**: The UI provides Designer layout presets and template layouts. Live API calls to Gemini or external LLMs are not yet hooked up.
- **Options**:
  1. *Option A (Ground Rule 3 Test Harness)*: Build a robust local mock/fake AI provider that simulates streaming output, outlines, timeouts, 429 errors, malformed JSON, and prompt-injection text for automated testing.
  2. *Option B (Fastify Gateway)*: Stand up the backend Fastify API gateway with Better Auth and Gemini API keys (Phase 3 & Phase 9).
- **Recommendation**: Build the fake AI provider test harness in Phase 2/Phase 6 as instructed by the user, keeping tests offline and hermetic.
