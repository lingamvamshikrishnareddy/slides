---
description: Testing standards, coverage bars, and verification rules for Deckforge
activation: model_decision
---

# Deckforge Testing Rules

## Standards & Coverage
- **Unit & Integration**: Vitest + Testing Library. Target coverage >= 85% for `doc-model`, `commands`, `geometry`, `importers`, and `exporters`.
- **E2E**: Playwright covering core user journeys: create slide, insert text/shape/image, transform, reorder, undo/redo, save/load, and presentation.
- **Accessibility**: Automated axe-core checks in Playwright e2e tests.
- **Fidelity**: PPTX round-trip tests with structural AST diffs and image diff thresholds.

## Required Verification Checklist
Before declaring any phase complete:
1. `pnpm typecheck` (0 errors across all workspaces)
2. `pnpm lint` (0 lint/formatting errors)
3. `pnpm test` (all unit and integration tests passing)
4. `pnpm e2e` (Playwright tests passing)
5. Interactive browser verification with screenshots attached to the Walkthrough artifact.
