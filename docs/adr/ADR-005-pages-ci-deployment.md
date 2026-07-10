# ADR-005: GitHub/GitLab Pages deployment with committed CI pipelines

**Status:** Accepted
**Date:** 2026-07-08
**Deciders:** André Carvalho

## Context

The owner wants the site online with minimal ceremony and chose Pages hosting when offered the alternatives. The company works with GitLab (DSwiss), while GitHub is the likely home for a personal project — so both should work out of the box. A constraint from the build environment: the development sandbox could not reach the npm registry, so no `package-lock.json` could be generated at delivery time.

## Decision

Commit ready-to-run CI pipelines for both platforms: `.github/workflows/deploy.yml` (build + deploy via GitHub's official Pages actions) and `.gitlab-ci.yml` (build + publish `public/` Pages artifact). Pipelines run `npm install` rather than `npm ci` because no lockfile ships with the repository yet. Vite's relative `base: "./"` keeps the same build valid for either platform's sub-path URL, or any other static host.

## Options Considered

### Option A: GitHub Pages via Actions (included)

**Pros:** free; zero-config after one settings toggle; official actions handle artifact upload and deployment.
**Cons:** public repo required on the free tier for Pages.

### Option B: GitLab Pages via `.gitlab-ci.yml` (included)

**Pros:** free; works on private repos; no settings toggle at all — push and it publishes.
**Cons:** first pipeline run needs a runner available (shared runners fine).

### Option C: Netlify / Vercel

**Pros:** slickest DX, preview deploys, instant rollbacks.
**Cons:** another account/service to manage; the owner selected Pages. Still supported implicitly — `dist/` is host-agnostic.

## Trade-off Analysis

Committing both pipelines costs two small files and removes the platform decision from the critical path — whichever remote the repo is pushed to, deployment works. `npm install` vs `npm ci` trades perfectly reproducible builds for the ability to build without a lockfile; the dependency ranges are conservative (caret on stable majors).

## Consequences

- First push to either platform produces a live site with no further configuration (GitHub needs the one-time Pages source toggle).
- Builds are not bit-reproducible until a lockfile is committed.
- The first CI run doubles as the project's first full `vite build` verification (the sandbox network policy prevented running it at delivery time).

## Action Items

1. [x] Commit both CI pipelines and set Vite `base: "./"`.
2. [ ] After the first local/CI `npm install`, commit the generated `package-lock.json` and switch pipelines back to `npm ci`.
3. [ ] Confirm the first Pages deployment succeeds.
