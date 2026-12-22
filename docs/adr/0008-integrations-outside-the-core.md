# 0008. Integrations live outside the core

Status: accepted

## Context

Users want the form summary next to their training log (openGym), and later other apps.

## Decision

Exporters live in `exporters/`, never in `src/openspotter/`. The core never imports them. The
openGym exporter is optional, uses the user's own Workouts token, and only adds a note to a session
the user already logged: weights and sets stay as logged.

## Consequences

- Adding an integration cannot change the analysis or its determinism
  ([0002](0002-deterministic-core.md)).
- The video and the JSON never leave the machine. The exporter reads the user's own openGym
  profile and writes it back with one summary line added to that session's note, and only when the
  user runs it.
