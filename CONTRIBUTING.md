# Contributing

## Coaches: review the rules

The thresholds that decide `depth_ok` and the form flags live in `rules/*.yaml`. They start as
`status: draft`. To review a rules file:

1. Open a pull request that edits the file (for example `rules/squat.yaml`).
2. Explain each threshold you change and the school or reference it follows (`school`).
3. Review the `cues` too: one short cue per flag, about form only (ADR 0007).
4. Add your name to `reviewed_by`. Once enough coaches agree, `status` becomes `reviewed`.

Your name stays in the rules file you validated.

## Code

```bash
uv sync
uv run pytest
uv run ruff check . && uv run ruff format --check .
uv run pyright
claude plugin validate .
```

Read `AGENTS.md` for the project principles. Never commit videos: tests use synthetic poses.
