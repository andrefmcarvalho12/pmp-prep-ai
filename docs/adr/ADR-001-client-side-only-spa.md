# ADR-001: Client-side-only single-page application (no backend)

**Status:** Superseded by [ADR-006](ADR-006-supabase-backend.md)
**Date:** 2026-07-08 (superseded 2026-07-10)
**Deciders:** André Carvalho

## Context

The product is a study tool for one primary user (extensible to more). Requirements are practice tests, per-question timing, answer reveal, and results — none of which inherently need a server. The site must be easy to put online at zero or near-zero cost, and question content must be extensible by the owner.

## Decision

Build a fully client-side SPA. All state (imported questions, theme preference) lives in the browser's localStorage. The question bank ships as a static JSON asset. There is no server, no database, and no account system.

## Options Considered

### Option A: Client-side-only SPA (chosen)

| Dimension | Assessment |
|-----------|------------|
| Complexity | Low |
| Cost | Zero (static hosting) |
| Scalability | Excellent for read-only content (CDN-served) |
| Team familiarity | High |

**Pros:** free static hosting (Pages/Netlify); no attack surface, no data protection obligations — nothing leaves the browser; trivially portable; works offline once loaded.
**Cons:** no cross-device sync; no shared question bank or user accounts; analytics limited to client-side tools.

### Option B: SPA + lightweight backend (API + DB)

| Dimension | Assessment |
|-----------|------------|
| Complexity | Medium |
| Cost | Monthly hosting; ops burden |
| Scalability | Fine, but unnecessary for current load |
| Team familiarity | Medium |

**Pros:** accounts, progress history across devices, central question bank, usage analytics.
**Cons:** hosting cost and maintenance; auth and GDPR obligations for a study tool that doesn't need personal data; slows down the first release considerably.

## Trade-off Analysis

The decisive factors are cost, time-to-online, and data-protection simplicity. Every backend benefit (sync, accounts, shared bank) is a *future* need, while its costs (ops, security, compliance) start on day one. A static SPA can later gain a backend without a rewrite because scoring/validation logic is already isolated in pure modules.

## Consequences

- Deployment is a static file upload; hosting is free.
- User data never leaves the device — no privacy overhead.
- Progress history and multi-device sync are impossible until a backend is added.
- localStorage limits imported-bank size (practically irrelevant: thousands of questions fit in ~5 MB).

## Action Items

1. [x] Keep all logic that would move server-side (scoring, validation) in dependency-free `lib/` modules.
2. [ ] Revisit if multi-user or cross-device requirements appear.
