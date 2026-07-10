# ADR-004: State-based view switching instead of a URL router

**Status:** Accepted
**Date:** 2026-07-08
**Deciders:** André Carvalho

## Context

The app has six views (Home, Setup, Test, Results, About, Contact) with a linear primary flow. Deployment targets are GitHub/GitLab Pages, which serve static files from a repository sub-path (`https://user.github.io/repo/`) and return 404 for unknown deep links unless workarounds are added. Mid-test navigation must also be guarded — leaving a running test discards it.

## Decision

Switch views with a single piece of React state (`view`) in `App.jsx`. Do not add `react-router`. Combine this with Vite's `base: "./"` so all asset URLs are relative and the same build works from any sub-path.

## Options Considered

### Option A: `react-router` with URL routes

**Pros:** deep-linkable URLs; browser back/forward; familiar convention.
**Cons:** SPA fallback hacks required on Pages (404.html redirect trick) or hash-based URLs; a dependency and its upgrades; deep-linking into a timed test is semantically wrong anyway (the test state wouldn't exist); back-button during a test would silently destroy it without extra guard code.

### Option B: State-based views (chosen)

**Pros:** zero dependencies; no Pages routing workarounds; navigation guard is one `confirm()` in a single `navigate()` function; view transitions are plain conditional rendering.
**Cons:** no deep links (acceptable: only Home/About are meaningfully linkable); no back/forward integration.

## Trade-off Analysis

Router value scales with the number of shareable, addressable pages. Here the core experience (a timed test) is inherently session-bound and must *not* be addressable. The one real loss — linking directly to About — is trivial next to the Pages-compatibility and simplicity gains.

## Consequences

- The build is host-agnostic: any sub-path, any static server, even `file://`.
- Browser back/forward doesn't switch views; a `beforeunload` guard protects against accidental tab closes during a test.
- If shareable URLs become a requirement, hash-based routing can be added without restructuring views.

## Action Items

1. [x] Centralize navigation in `App.jsx` with an in-test confirmation guard.
2. [ ] Revisit if marketing pages need shareable URLs.
