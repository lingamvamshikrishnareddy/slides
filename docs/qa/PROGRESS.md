# QA Bug Hunt Progress Log

**Branch**: `qa/slides-bug-hunt-2026-11-25`  
**Engineer**: Senior QA & Staff Software Engineer  
**Started**: 2026-11-25  

---

## Phase Checklist & Execution Status

- [x] **Phase 0: Discover (Read-only Architecture & Baseline)**
  - Baseline checks: `pnpm typecheck` (0 errors), `pnpm test` (15/15 passed), `pnpm build` (clean).
  - Dev server verified live on `http://localhost:3000`.
  - Architecture map and top 10 riskiest modules documented in `docs/qa/00-architecture.md`.
  - Feature readiness confirmed: PPTX OOXML export is scheduled for Phase 5; AI features scheduled for Phase 9. Lossless `.deck` zip format, JSON, and PDF print export are active.

- [ ] **Phase 1: Static Code Review & Vulnerability Audit**
  - Geometry math, hit-testing, z-index ordering, event listeners, memory leaks, security.
  - Deliverable: `docs/qa/BUGS.md`.

- [ ] **Phase 2: Unit Test Expansion (TDD)**
  - Positive, Negative, Boundary, Text/Unicode, State tests covering Geometry, Snapping, Slide operations, Undo/Redo, and Serialization.

- [ ] **Phase 3: Integration & File IO Testing**
  - Lossless `.deck` package verification, large slide deck loading (20+ to 200 slides), fake AI provider test harness.

- [ ] **Phase 4: End-to-End & Device Testing**
  - Viewport responsiveness, keyboard shortcuts, canvas auto-fit, presenter mode.

- [ ] **Phase 5: Import/Export Fidelity Audit**
  - Verification of `.deck` zip round-trips, PDF layout preservation, and documentation of PPTX roadmap.

- [ ] **Phase 6: Domain Features & Fake AI Provider Harness**
  - Fake AI provider implementation covering edge cases (outlines, timeouts, 429 errors, malformed JSON, prompt injection).

- [ ] **Phase 7: Security, Accessibility & Performance**
  - XSS sanitization, ARIA compliance, 500-slide stress test profiling.

- [ ] **Phase 8: Fixes, Verification & Final Report**
  - Fix protocol applied, all tests green, final audit report generated.
