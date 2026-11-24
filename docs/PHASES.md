# Deckforge Phases

| Phase | Description | Status | Exit Criteria Met |
| :--- | :--- | :--- | :--- |
| **Phase 0** | Foundation: Monorepo, TS config, UI tokens, platform adapter, tests | **In Progress** | Pending implementation |
| **Phase 1** | Model, renderer, basic editor: doc-model, commands, canvas, handles, .deck save/load | **In Progress** | Pending implementation |
| **Phase 2** | Full editor: rich text, shapes, tables, snapping, masters, themes, keyboard shortcuts | Pending | – |
| **Phase 3** | Backend, accounts, dashboard: Fastify API, Postgres, auth, asset upload, cloud sync | Pending | – |
| **Phase 4** | Real-time collaboration: Hocuspocus, presence, comments, offline queue | Pending | – |
| **Phase 5** | Import and export: PPTX round-trip, PDF, PNG/JPG, warning report | Pending | – |
| **Phase 6** | Presenting: Slideshow, transitions, animation engine, presenter view | Pending | – |
| **Phase 7** | Rich content: Charts (ECharts), video/audio, icons, equations, code blocks | Pending | – |
| **Phase 8** | Desktop app: Electron shell, native menus, file associations, auto-update | Pending | – |
| **Phase 9** | AI: Gateway, deck generation, tone rewrite, Designer suggestions | Pending | – |
| **Phase 10** | Hardening & launch: Performance profiling, a11y audit, i18n/RTL, telemetry | Pending | – |
| **Stretch** | Morph transition, SSO/SAML, Google Slides import, video export | Pending | – |

---

## Current Milestones: Phase 0 & Phase 1
- **Goal**: Establish the production monorepo infrastructure, define the Zod-validated Yjs document model, implement the command bus with scoped undo/redo, build the DOM+SVG slide renderer, provide an interactive canvas with transform handles and filmstrip slide management, and enable saving/loading `.deck` native zip files.
- **Verification Plan**:
  - `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm e2e`
  - Browser verification of a multi-slide deck with text, shapes, and image elements.
