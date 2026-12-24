# 0008. Integrations live outside the core

Status: accepted

## Context

Users want the form summary next to their training log (openGym), and later other apps.

## Decision

Exporters live in `exporters/`, never in `src/openspotter/`. The core never imports them. The
openGym exporter is optional, uses the user's own Workouts token, and only writes the note of one
set the user already logged: weights, reps and every other field stay as logged. It reads the
main fix from the result's `feedback`, so it still never imports openspotter.

It never guesses the set (`--set N`, else the only filmed working set, else the only done working
set with the detected reps, else it stops and lists them) and never overwrites the user's own
note: its own earlier note is replaced, a user's note is kept with the line after it (the cue
shortened or dropped to fit openGym's 140 characters), otherwise nothing is written.

## Consequences

- Adding an integration cannot change the analysis or its determinism
  ([0002](0002-deterministic-core.md)).
- The video and the JSON never leave the machine. The exporter reads the user's own openGym
  profile and writes it back with that set's note changed, and only when the user runs it.
- openGym cleans and caps a set note only in its app; a token write skips that, so the exporter
  removes control characters and keeps the note within 140 characters itself, counted in UTF-16
  units as openGym's JavaScript counts them.
