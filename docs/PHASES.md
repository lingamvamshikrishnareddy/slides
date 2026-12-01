# Deckforge Phases Status

| Phase | Description | Status | Exit Criteria Met |
| :--- | :--- | :--- | :--- |
| **Phase 0** | Foundation: Monorepo, TS config, UI tokens, platform adapter, tests | **Complete** | Monorepo active, strict TS clean, Vitest passing, WebPlatform verified |
| **Phase 1** | Model, renderer, basic editor: doc-model, commands, canvas, handles, .deck save/load | **Complete** | Zod+Yjs schemas, command bus with undo/redo, SlideRenderer, responsive canvas with auto-fit, Ribbon toolbar with File/Home/Insert/Design/Transitions/View/Format, Filmstrip with live thumbnails, Presentation slideshow mode, native .deck zip IO |
| **Phase 2** | Full editor: rich text (TipTap), tables, image crop/effects, snapping guides, align/distribute, masters, themes | Next | – |
| **Phase 3** | Backend, accounts, dashboard: Fastify API, Postgres, auth, asset upload, cloud sync | Pending | – |
| **Phase 4** | Real-time collaboration: Hocuspocus, presence, comments, offline queue | Deferred (End of Project) | – |
| **Phase 5** | Import and export: PPTX export & import, PDF export, PNG zip export, warning report | **Complete** | Native ECMA-376 `.pptx` export (`pptxgenjs`), `.pptx` import (`jszip` + `fast-xml-parser`), multi-page `.pdf` export (`jspdf` + `SlideRenderer`), `.png` zip export, Ribbon File menu & quick actions, round-trip & 100-slide stress tests |
| **Phase 6** | Presenting: Slideshow, transitions, animation engine, presenter view | Pending | – |
| **Phase 7** | Rich content: Charts (ECharts), video/audio, icons, equations, code blocks | Pending | – |
| **Phase 8** | Desktop app: Electron shell, native menus, file associations, auto-update | Pending | – |
| **Phase 9** | AI: Gateway, deck generation, tone rewrite, Designer suggestions | Pending | – |
| **Phase 10** | Hardening & launch: Performance profiling, a11y audit, i18n/RTL, telemetry | Pending | – |

---

## How to Run
```bash
# Start development server (Web app on http://localhost:3000)
pnpm dev

# Run all TypeScript typechecks across the monorepo
pnpm typecheck

# Run unit and integration tests across all packages
pnpm test
```
