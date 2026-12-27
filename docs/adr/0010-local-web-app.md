# 0010. A web app that runs on the user's machine

Status: accepted

## Context

Coaches who label clips should not have to write a CSV, and people who lift should be able to
review their clips without a chat or a JSON. ADR 0001 turned down a web app because hosting one
meant uploading videos.

## Decision

`web/` holds one React app (Vite, Tailwind, strict TypeScript) that never uploads a video. It starts
with the judging table: the browser reads the clips from disk and writes the CSV files `evals/`
reads. The page can be served from a static host, since only its code is published. Its types are
generated from `schemas/result.v1.json`, so the Pydantic models stay the only definition.

The judging table never shows what openspotter detected: labels must not be influenced by it.

## Consequences

- ADR 0003 stands, and the built page's content security policy makes the browser enforce it.
- The repository has a second toolchain (Node). The core does not know it exists, and the plugin
  does not need it.
- Whoever runs the evals still has to get the clips to the coach, with consent.
