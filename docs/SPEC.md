# Deckforge: Build Spec and Prompts for Antigravity

Working name for a Google Slides / PowerPoint class presentation editor, shipped as a web app and a desktop app from one codebase. Prepared 24 Nov 2026.

## 1. How to use this document
1. Create an empty repo and open it in Antigravity.
2. Save this whole document as `docs/SPEC.md`.
3. Create the rule and workflow files from section 8 (Antigravity reads `AGENTS.md` or `GEMINI.md` at the repo root, `.agents/rules/*.md` for rules, and `.agents/workflows/*.md` for slash-command workflows).
4. Open the Agent Manager, choose Planning mode, paste the Master Prompt from section 2.
5. Run one phase per conversation (section 7). For each phase, review the Implementation Plan artifact before approving, and check the Walkthrough artifact (with screenshots) when it finishes.

A full PowerPoint-class editor is a large product. Building it phase by phase, with a working app after every phase, is what makes an agent succeed. Asking for everything in one shot will not.

---

## 2. Master Prompt

You are the lead engineer building Deckforge: a production-grade presentation editor in the class of Google Slides and Microsoft PowerPoint, delivered as (1) a web app and (2) a cross-platform desktop app (Windows, macOS, Linux) from one shared codebase.

First read `docs/SPEC.md` and `AGENTS.md` completely. They define the architecture, folder layout, feature scope, phases and quality bars. Follow them exactly; if you must deviate, write the reason in `docs/DECISIONS.md`.

### NON-NEGOTIABLE PRINCIPLES
1. **TypeScript strict everywhere**. pnpm workspaces + Turborepo monorepo with the exact folder layout in `docs/SPEC.md` section 4.
2. **One source of truth**: a versioned, Zod-validated document model stored in a Yjs document. The UI never mutates it directly. Every change goes through a typed command in `packages/commands`, which also powers undo/redo, keyboard shortcuts, the command palette, collaboration and AI actions.
3. **One renderer** (`packages/renderer`) draws slides for the edit canvas, filmstrip thumbnails, slideshow, presenter view and PDF/PNG export, so what the user sees is what they present and export.
4. **Local-first**: the editor must work fully offline. Cloud sync, sharing and real-time collaboration are layers on top.
5. **Web and desktop share `packages/app`**. Platform differences live only behind adapters in `packages/platform`.
6. **Keyboard-first, WCAG 2.2 AA, i18n and RTL ready from day one**. Dark mode and light mode.
7. **Use only open-licensed fonts, icons and templates**. Do not copy Microsoft or Google assets, names or UI artwork.
8. **Never fake a feature**. If something cannot be completed, record it in `docs/KNOWN_GAPS.md` with the reason.

### HOW TO WORK
- Work on exactly one phase at a time (given below as CURRENT PHASE). Produce a Task List and Implementation Plan first.
- Write tests alongside code. Before finishing a phase run: `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm e2e`.
- Start the dev server, drive the app in the browser, and attach screenshots to the Walkthrough.
- Use small conventional commits. Keep each package independently testable.
- At the end, update `docs/PHASES.md` with what is done, what is left, and how to run it.

**CURRENT PHASE**: Phase 0 (Foundation) and Phase 1 (Document model, renderer, basic editor). Stop after Phase 1 and wait for my review.

---

## 3. Architecture

### 3.1 Stack
| Layer | Choice | Reason |
| :--- | :--- | :--- |
| Language / repo | TypeScript (strict), pnpm, Turborepo | One language across web, desktop, server |
| Web UI | React 19, Vite, TanStack Router, Tailwind, Radix primitives | Fast, accessible, no framework lock-in for an editor-style app |
| UI state | Zustand (ephemeral), TanStack Query (server data) | Document state is NOT in these; it lives in Yjs |
| Slide rendering | DOM + SVG on a fixed 960×540 pt stage, scaled with CSS transform | Native text editing, IME, spellcheck, accessibility, easy thumbnails and PDF export |
| Rich text | TipTap (ProseMirror) bound with y-prosemirror | Mature, collaborative, extensible |
| Collaboration | Yjs, Hocuspocus server, y-indexeddb, fractional-indexing | CRDT with offline support and per-user undo |
| API | Node 22, Fastify, Zod + OpenAPI | Typed REST usable by web, desktop and third parties |
| Data | PostgreSQL 16 with Drizzle ORM, Redis, S3-compatible storage (MinIO in dev) | Standard, portable |
| Jobs | BullMQ workers | Export, import, thumbnails, AI tasks |
| Auth | Better Auth (Google, Microsoft, GitHub OAuth, magic link, passkeys) | Desktop signs in through the system browser with PKCE and a deep link |
| Charts | Apache ECharts (SVG renderer) | Rich chart types, crisp output |
| Export | Own OOXML writer on JSZip (pptxgenjs allowed for charts), Playwright for PDF/PNG, sharp for images | PDF is rendered by the same renderer, so it matches the screen |
| Import | JSZip + fast-xml-parser mapped to the Deckforge model | Controlled fidelity |
| Desktop | Electron, electron-builder, electron-updater | Same Chromium everywhere, so layout and fonts match the web build |
| AI | Provider-agnostic gateway (Gemini default; Anthropic and OpenAI adapters) | AI emits commands, never raw edits |
| Quality | Vitest, Testing Library, Playwright, visual regression, PPTX fixture corpus, OpenTelemetry | Round-trip fidelity needs automated proof |

### 3.2 System Overview
```text
 apps/web (Vite entry)        apps/desktop (Electron main + preload)
   WebPlatform adapter           ElectronPlatform adapter
          \                          /
           +------ packages/app ----+     (editor shell, dashboard, routes)
                     |
   commands -> doc-model (Yjs + Zod) -> renderer -> canvas/thumbs/present/export
                     |
              collab-client (y-indexeddb offline + websocket sync)
                     |
   apps/collab (Hocuspocus)    apps/api (Fastify REST)    apps/worker (BullMQ)
          \                          |                        /
           +---------- PostgreSQL / Redis / S3 -------------+
```

### 3.3 Units and Document Model
- Units are **points (1/72 inch)**. Default slide is 960×540 pt (16:9). Also support 4:3, A4, letter and custom sizes. Convert at the OOXML boundary only (1 pt = 12 700 EMU).
- Hierarchy: Deck → theme, masters, layouts, sections, slides, assets, fonts → Slide → background, layoutId, elements (ordered by fractional-index key), notes (rich text), transition, animations, hidden flag.
- Element types: text, shape, image, video, audio, table, chart, line/connector, freeform path, group, equation (KaTeX), code block, embed (web content).
- Every element has: `id`, `name`, `x`, `y`, `w`, `h`, `rotation`, `flipX`, `flipY`, `opacity`, `locked`, `hidden`, `altText`, optional placeholder binding (`type` + `index`), and style references to theme tokens (color, font, effect) instead of hard-coded values where possible.
- Yjs mapping: deck `Y.Map`; `slideOrder` `Y.Array` of ids; slides `Y.Map` of slide `Y.Maps`; elements as `Y.Map` keyed by id with a fractional-index z string (avoids array-move conflicts); text bodies as `Y.XmlFragment`.
- Schema is versioned with `schemaVersion` and migrations in `packages/doc-model/src/migrations`. Old files must always open.
- Native file format `.deck` is a zip containing `manifest.json`, a Yjs snapshot, a JSON mirror for tooling and `assets/`.

### 3.4 Commands and History
- A command is a pure function `(ctx, args) => void` that runs inside one Yjs transaction tagged with an origin. Examples: `element.move`, `element.resize`, `text.applyMark`, `slide.duplicate`, `theme.apply`.
- Undo/redo uses `Y.UndoManager` scoped to the local user's origin, so collaborators never undo each other's work.
- The same commands are called by menus, shortcuts, the command palette, drag handles, macros and the AI assistant.

### 3.5 Rendering and Editing
- `<SlideRenderer slide theme mode>` is a pure component, with modes `edit | thumb | present | export`.
- The edit overlay (selection box, resize and rotate handles, smart guides, rulers, marquee, remote cursors) is a separate layer above the renderer.
- Only the text box being edited mounts a TipTap editor; all other text renders as static HTML from stored content, which keeps large slides fast.
- Text autofit (shrink on overflow), columns, bullets and numbering, line and paragraph spacing, superscript and subscript, hyperlinks, text direction (LTR/RTL), and per-run language for spellcheck.
- Shapes come from preset geometry generated from the open ECMA-376 preset shape definitions, with adjustment handles. Freeform and pen tool use editable Bézier paths.
- Thumbnails: rendered by the same renderer at small scale, cached by content hash, and virtualized in the filmstrip.
- Fonts: self-hosted open fonts (Fontsource), user-uploaded WOFF2, and system fonts on desktop. Fonts are embedded on PDF export and referenced in the PPTX.

### 3.6 Collaboration
- Hocuspocus authenticates by token, enforces role (viewer, commenter, editor) per connection, persists Yjs updates to Postgres, and compacts them to snapshots.
- Presence: colored cursors, selections, and a "following" mode. Comments and suggestions are stored in Postgres and mirrored to clients over the same socket.
- Version history: automatic snapshots plus named versions, with preview and restore (restore creates a new version, never destroys history).

### 3.7 Import and Export
| Format | Import | Export | Notes |
| :--- | :--- | :--- | :--- |
| .pptx | Yes | Yes | Native text, shapes, images, tables, charts, notes, masters, layouts, transitions. Unsupported features become flattened images with a warning report |
| .pdf | – | Yes | Playwright renders with the shared renderer; fonts embedded; optional handouts and notes pages |
| .png / .jpg / .svg | – | Yes | Per slide or zip of all |
| Google Slides | Yes (v2) | – | Through Drive API export to PPTX |
| .odp, .key | Best effort (v2) | – | Optional |
| .deck | Yes | Yes | Native, lossless |
| HTML / video (MP4) | – | v2 | Self-contained web deck; video through headless render |

Every importer and exporter has a round-trip test: fixture → model → export → re-import → structural diff, plus a rendered image diff against a threshold.

### 3.8 Presenting
- Slideshow mode with transitions (fade, push, wipe, zoom, flip, cube; morph as stretch) and animation engine on Web Animations API.
- Presenter view in a second window: current slide, next slide preview, notes, timer, laser pointer, pen/highlighter, blackout, jump.
- Audience share link for follow-along, phone remote control via QR code + WebSocket relay, optional live Q&A.

### 3.9 Desktop App
- Main process: windows, native menus, recent files, file associations for `.deck` and `.pptx`, deep links, auto-update, crash reporter, safeStorage.
- Security: contextIsolation on, sandbox on, no Node in renderer, typed IPC with Zod, strict CSP.
- Local-first files: open and save on disk with autosave and crash recovery; sign in to sync to cloud. Works fully offline.
- Packaging: macOS universal signed/notarized, Windows signed installer (MSIX or NSIS), Linux AppImage and deb.

### 3.10 AI Layer
- Generate deck from prompt, outline, document, URL; rewrite, shorten, expand, tone; translate; notes; images; alt text; layout suggestions; charts from data.
- AI returns structured plan converted into commands, shown as preview before user accepts. AI never writes to document directly without accepted preview.
- Keys on server. Per-workspace policy to disable AI. Usage metering and rate limits.

### 3.11 Security, Privacy, Operations
- Row-level authorization on every query; signed upload URLs; malware/type checks; SVG sanitization; rate limiting; audit log.
- Share links with role, expiry, password, domain restriction. Org workspaces, SSO in v2.
- OpenTelemetry, structured logs, error reporting, opt-in analytics. Backups, data export, account deletion, GDPR tooling.

---

## 4. Monorepo Folder Structure

```text
deckforge/
├── AGENTS.md
├── .agents/
│   ├── rules/
│   │   ├── architecture.md
│   │   ├── frontend.md
│   │   ├── backend.md
│   │   └── testing.md
│   └── workflows/
│       ├── start-phase.md
│       ├── add-element-type.md
│       ├── add-shape-preset.md
│       └── roundtrip-check.md
├── docs/
│   ├── SPEC.md  PHASES.md  DECISIONS.md  KNOWN_GAPS.md
│   └── adr/
├── apps/
│   ├── web/                 # Vite entry, WebPlatform, PWA manifest, service worker
│   ├── desktop/
│   │   ├── src/main/        # windows, menus, updater, file association, IPC handlers
│   │   ├── src/preload/     # contextBridge API
│   │   ├── src/renderer/    # entry that mounts packages/app with ElectronPlatform
│   │   └── electron-builder.yml
│   ├── api/                 # Fastify REST, auth, decks, assets, sharing, comments, billing hooks
│   ├── collab/              # Hocuspocus server, persistence, permissions, compaction
│   ├── worker/              # BullMQ: export-pdf, export-pptx, import-pptx, thumbs, ai, cleanup
│   └── marketing/           # Landing site and template gallery (optional)
├── packages/
│   ├── app/                 # Editor shell and screens
│   ├── doc-model/           # Types, Zod schemas, Yjs mapping, migrations, validators
│   ├── commands/            # All document commands, selection logic, clipboard, undo
│   ├── geometry/            # Math: transforms, snapping, guides, alignment, hit-testing
│   ├── renderer/            # SlideRenderer, element renderers, effects, fonts loader
│   ├── text/                # TipTap extensions, autofit, lists, spellcheck, RTL
│   ├── shapes/              # Preset geometry, adjust handles, connectors, path tools
│   ├── tables/              # Table model, merge/split, styles, paste from Excel/CSV
│   ├── charts/              # Chart model, ECharts adapter, data editor, PPTX chart mapping
│   ├── animations/          # Timeline model, transition and animation runtime
│   ├── collab-client/       # Yjs provider, offline, presence, comments sync
│   ├── importers/           # pptx/, deck/, gslides/
│   ├── exporters/           # pptx/, pdf/, images/, deck/, html/
│   ├── ai/                  # Gateway, prompts, schemas, plan-to-commands
│   ├── platform/            # Adapter interface + web and electron implementations
│   ├── ui/                  # Design system: buttons, menus, dialogs, color picker, tokens
│   ├── i18n/                # Message catalogs, ICU formatting, RTL helpers
│   ├── templates/           # Open-licensed themes and starter decks
│   ├── test-fixtures/       # Real PPTX corpus, golden images, sample decks
│   └── config/              # tsconfig, eslint/biome, tailwind preset
├── infra/
│   ├── docker-compose.yml   # postgres, redis, minio, mailpit
│   ├── docker/              # Dockerfiles for api, collab, worker
│   └── deploy/              # IaC examples
├── e2e/                     # Playwright suites (web and Electron)
├── .github/workflows/       # ci.yml, release-desktop.yml, e2e.yml
├── turbo.json  pnpm-workspace.yaml  package.json  tsconfig.base.json
└── .antigravityignore
```

---

## 5. Feature Scope
(See section 7 for phase mappings)

---

## 6. Quality Bars
- **Performance**: 60 fps while dragging on slide with 100 elements; open 200-slide deck in under 2s; filmstrip virtualized; dashboard route under 300 KB gzipped JS.
- **Fidelity**: PPTX round-trip within 0.5 pt, rendered image diff under agreed threshold; unsupported features reported, never silently dropped.
- **Reliability**: No data loss on crash/offline; persisted documents pass Zod validation; migrations tested against old fixtures.
- **Testing**: Unit coverage >= 85% on doc-model, commands, geometry, importers, exporters; Playwright e2e for all core workflows.
- **Accessibility**: WCAG 2.2 AA, axe checks in CI, full keyboard operability.
- **Security**: Hardened Electron, dependency audit in CI, no secrets in client, authorization tests.
- **Developer experience**: `pnpm dev` starts everything, `pnpm check` runs all checks.

---

## 7. Phased Build Plan
- **Phase 0: Foundation**. Monorepo, tsconfig, lint and format, Vitest, Playwright, CI, docker-compose, design system tokens and base components, platform adapter interfaces, i18n scaffold, AGENTS.md and workflows. Exit: `pnpm dev` opens an empty shell; `pnpm check` is green in CI.
- **Phase 1: Model, renderer, basic editor**. doc-model with Zod and Yjs, command bus, undo, renderer, canvas with selection and transform handles, text, rectangle, ellipse and image elements, filmstrip, new/duplicate/delete/reorder slide, local save and load as .deck. Exit: build a three-slide deck, reload, and see it unchanged; undo/redo works across all commands.
- **Phase 2: Full editor**.
- **Phase 3: Backend, accounts, dashboard**.
- **Phase 4: Real-time collaboration**.
- **Phase 5: Import and export**.
- **Phase 6: Presenting**.
- **Phase 7: Rich content**.
- **Phase 8: Desktop app**.
- **Phase 9: AI**.
- **Phase 10: Hardening and launch**.
- **Stretch (v2)**: Morph transition, SSO/SAML, Google Slides import, video export, etc.

---

## 8. Files to create for Antigravity
Defined in `AGENTS.md`, `.agents/rules/*`, `.agents/workflows/*`, `.antigravityignore`.
