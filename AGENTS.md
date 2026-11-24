# Deckforge agent rules

- Read docs/SPEC.md before any task. It is the source of truth for architecture, folders and scope.
- TypeScript strict. No `any` without a comment explaining why. Zod-validate all external input.
- Document state lives only in Yjs via packages/doc-model. Mutate it only through packages/commands.
- Slides are drawn only by packages/renderer. Do not create a second rendering path for thumbnails, present mode or export.
- UI state lives in Zustand. Server data lives in TanStack Query. Never copy document state into them.
- Web and desktop must share packages/app. Anything platform specific goes through packages/platform.
- Every new package gets: README, public index.ts, unit tests, and an entry in turbo.json if needed.
- Every new document field needs: schema change, migration, command, renderer support, PPTX import and export mapping (or an entry in docs/KNOWN_GAPS.md), and a test.
- Accessibility: every interactive element is keyboard reachable, labeled, and has visible focus.
- Before declaring work done: pnpm typecheck && pnpm lint && pnpm test, plus pnpm e2e for UI changes.
- Do not install large dependencies without recording the reason in docs/DECISIONS.md.
- Never commit secrets. Use .env.example.
