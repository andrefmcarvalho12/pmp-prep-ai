# ADR-002: React + Vite for the deployable application

**Status:** Accepted (supersedes the single-file prototype architecture)
**Date:** 2026-07-08
**Deciders:** André Carvalho

## Context

Iteration 1 was a single self-contained HTML file — ideal for validating behavior, but hard to maintain as the product grows: one 900-line file, no modules, no dependency management, manual DOM updates. The owner asked for "a proper project structure" that can be put online, and chose React + Vite when offered the alternatives.

## Decision

Rebuild the UI as a React 18 application bundled by Vite 5, preserving the prototype's verified behavior. Extract non-UI logic into plain ES modules (`lib/bank.js`, `lib/score.js`) that do not import React.

## Options Considered

### Option A: Keep the single HTML file

| Dimension | Assessment |
|-----------|------------|
| Complexity | Lowest to ship, highest to evolve |
| Cost | Zero tooling |
| Scalability | Poor beyond ~1k lines |
| Team familiarity | High |

**Pros:** zero build step; opens from disk; nothing to install.
**Cons:** no componentization or module boundaries; state managed by hand across the DOM; hard to test, review, and extend.

### Option B: React + Vite (chosen)

| Dimension | Assessment |
|-----------|------------|
| Complexity | Medium (one build step) |
| Cost | Free, open-source toolchain |
| Scalability | Good — component model, module graph |
| Team familiarity | High (most-used UI stack) |

**Pros:** declarative state → UI mapping fits a test engine (timer, selection, reveal states); componentized views; Vite gives instant dev server and optimized static builds; huge ecosystem if features grow.
**Cons:** requires Node.js to build; ~140 kB of framework JS; build pipeline needed for deployment.

### Option C: Next.js / Astro (SSG frameworks)

**Pros:** file-based routing, SSR/SSG options, image optimization.
**Cons:** server-oriented features are dead weight for a purely client-side tool; heavier mental model; Pages deployment needs extra configuration (`next export` etc.). Rejected as over-engineering.

## Trade-off Analysis

The single file optimizes for "today"; React + Vite optimizes for "every change after today" at the cost of one build step — which CI absorbs anyway. Vanilla-with-modules (a middle path) was folded into Option A: it fixes file organization but still leaves manual DOM state management, which is where the prototype's complexity actually lived.

## Consequences

- The codebase is organized into 9 components/views plus 2 logic modules instead of one file.
- A build step now exists; deployment happens through CI (see ADR-005).
- The unbuilt source no longer runs by double-clicking a file; `npm run dev` is required locally. The Iteration-1 file remains available for zero-install use.

## Action Items

1. [x] Port all behavior from the verified prototype.
2. [x] Keep scoring/validation logic React-free for testability.
3. [ ] Add `vitest` unit tests to CI once dependencies can be installed.
