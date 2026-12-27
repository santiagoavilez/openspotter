# openspotter: rules for agents

## Principles

1. **The core knows nothing about Claude or openGym.** It takes a video and returns a JSON.
   The skill (`skills/`) and future exporters live outside `src/openspotter/`. The core never
   imports anything from the skill.
2. **Deterministic.** On the same machine, the same video with the same rules always gives the
   same JSON (across CPUs MediaPipe's landmarks shift slightly, so keep metrics robust to noise). The LLM never
   computes numbers: it only explains the ones in the JSON.
3. **Honest about what it doesn't know.** Every rep carries its confidence. If the landmarks look
   bad, that rep is not judged: say so and ask to re-record following the protocol.
4. **Private.** The video never leaves the user's machine: no uploads, no external services.
   No videos are committed.
5. **Simple stack.** No agent frameworks, no databases. Ask before adding a dependency.
6. **Language:** talk about "form", never "safe" or "dangerous". No diagnoses, no medical or
   injury promises.

## Code quality

Passing tests is the floor. The code has to be easy to read, change and extend by someone who did not
write it.

- **Reuse first.** Look for what already exists before writing. If it almost fits, improve it and use it
  in both places instead of adding a second version.
- **KISS and YAGNI.** The simplest code that does the job. No options, layers or "for later" code that
  nothing uses today.
- **DRY.** One place for each rule, number and text. Generate or derive a copy, or test that it matches.
- **SOLID, in practice.** One reason to change per module and function. Logic apart from the interface and
  from input and output. Depend on small, explicit types.
- **No filler.** No comments that repeat the code, no error handling for what cannot happen, no wrappers
  that only forward, no dead code. A comment says why, in one line when it can.
- **Names say what things are** in the project's words (rep, fault, lift, clip), with no abbreviations.
- **Leave it better.** Fix what you touch if it breaks these rules. A larger cleanup goes in its own commit.
- **Test behavior**, not implementation. Before calling a change done, reread the whole diff as a
  reviewer and cut what is not needed.

`web/` adds its own rules in `web/AGENTS.md`.

## Layout

- `src/openspotter/pose/mediapipe_backend.py` is the only module that imports `mediapipe`.
- `video.py`, `keyframes.py` and `overlay.py` are the only modules that import `cv2`.
- `reps.py` and `metrics.py` are pure functions. `lifts/<lift>.py` assembles each lift's result,
  `lifts/common.py` holds what lifts share, and `analysis.py` dispatches by lift.
- `web/` is the React app (ADR 0010), outside the core. `web/src/types/result.ts` is generated from
  the schema: `npm run types` in `web/` after regenerating it.
- `schemas/result.v1.json` is generated: `uv run openspotter schema > schemas/result.v1.json`.

## Commands

```bash
uv run pytest
uv run ruff check . && uv run ruff format --check .
uv run pyright
claude plugin validate .
cd web && npm run format && npm run lint && npm run typecheck && npm test && npm run build && npm run test:e2e
```

Code, comments, docs and `SKILL.md` are in English.
