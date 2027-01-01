# Architecture decision records

Product decisions behind openspotter: what was decided, why, and what it costs.

| ADR | Decision |
|---|---|
| [0001](0001-claude-code-plugin.md) | Ship as a Claude Code plugin |
| [0002](0002-deterministic-core.md) | The core measures, the LLM only explains |
| [0003](0003-video-stays-local.md) | The video never leaves the user's machine |
| [0004](0004-no-verdict-when-unsure.md) | No verdict on a rep the tool cannot see well |
| [0005](0005-relative-units.md) | Measure in thigh lengths, not centimeters |
| [0006](0006-draft-rules-reviewed-by-coaches.md) | Thresholds are draft rules that coaches review |
| [0007](0007-form-language.md) | Talk about form, never safety or injuries |
| [0008](0008-integrations-outside-the-core.md) | Integrations live outside the core |
| [0009](0009-feedback-main-fix.md) | The core picks the main fix: the flag on most reps |
| [0010](0010-local-web-app.md) | A web app that runs on the user's machine |
| [0011](0011-review-in-the-browser.md) | The review page analyzes in the browser |
| [0012](0012-saved-analyses.md) | Analyses are saved in the browser, without their video |
