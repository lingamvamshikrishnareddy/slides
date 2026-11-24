---
description: Frontend guidelines, state management, and UI rendering rules for Deckforge
activation: model_decision
---

# Deckforge Frontend Rules

## Stack & Structure
- **Framework**: React 19, Vite, TanStack Router, Tailwind CSS, Radix UI primitives.
- **Shell**: `packages/app` contains editor components, canvas, overlay, filmstrip, toolbar, menus, panels.
- **Entrypoints**: `apps/web` (Vite) and `apps/desktop` (Electron renderer) mount `packages/app` supplying their respective platform adapter from `packages/platform`.

## State Separation
- **Document state**: Lives ONLY in Yjs via `packages/doc-model`. Never duplicate document state into Zustand or React state.
- **UI state**: Zustand for ephemeral UI state (active tool, zoom level, pan position, panel visibility, drag preview).
- **Server data**: TanStack Query for remote REST data (user profile, deck list, collaborators).

## Canvas and Rendering
- Stage dimensions: Fixed 960×540 pt (16:9 default), scaled with CSS transform for zoom and pan.
- Pure renderer: `<SlideRenderer slide theme mode>` where mode is `edit | thumb | present | export`.
- Overlay layer: Selection box, resize/rotate handles, smart guides, marquee, remote cursors reside in a layer distinct from the slide renderer.
- Rich text: Only the active editing text box mounts TipTap. All other text renders as static HTML.

## Accessibility
- WCAG 2.2 AA compliant.
- Full keyboard navigation for every tool and handle.
- Focus rings visible at all times in both light and dark modes.
