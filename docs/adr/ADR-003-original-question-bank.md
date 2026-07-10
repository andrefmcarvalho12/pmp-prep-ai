# ADR-003: Original question bank instead of internet-sourced questions

**Status:** Accepted (deviation from the original specification)
**Date:** 2026-07-08
**Deciders:** André Carvalho

## Context

The specification asked for "random questions you found on internet". Actual PMP exam questions are confidential and copyrighted by PMI; commercial question banks are licensed content. Scraping either would create legal exposure and unreliable quality. The site still needs realistic exam-style content on day one, and the owner wants to grow the bank over time.

## Decision

Ship an original, purpose-written bank of 60 PMP-style questions (6 per knowledge area, all five process groups, each with four options, a keyed answer, and an explanation), and provide a first-class JSON import feature so the owner can add questions from properly licensed materials. The import format doubles as the storage schema of the built-in bank.

## Options Considered

### Option A: Scrape questions from the internet (as specified)

**Pros:** large volume quickly; zero authoring effort.
**Cons:** copyright infringement risk (PMI enforces actively); unknown correctness; inconsistent formats; sources rot.

### Option B: Original authored bank + user import (chosen)

**Pros:** no legal exposure; verified answers and explanations; consistent schema; import path lets the bank grow with licensed content.
**Cons:** authoring effort; launches with 60 questions rather than 180+.

### Option C: Integrate a licensed question-bank API

**Pros:** professional content at volume.
**Cons:** requires paid licensing and a backend proxy for API keys (conflicts with ADR-001); overkill for a personal study tool.

## Trade-off Analysis

Volume was traded for legality and correctness. The gap (60 vs 180) is mitigated by the import feature and by the UI being transparent when a mode exceeds the bank size. Growing to 180+ original questions is straightforward incremental work.

## Consequences

- The product is legally distributable and the answer key is trustworthy.
- The full 180-question simulation reuses the whole bank until more questions are added.
- Every question carries `knowledgeArea`/`processGroup` metadata, enabling the results breakdown and future adaptive selection.

## Action Items

1. [x] Author 60 validated questions with explanations.
2. [x] Implement JSON import with validation, template download, and localStorage persistence.
3. [ ] Grow the built-in bank toward 180+ questions.
