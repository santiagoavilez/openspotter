# Changelog

## Unreleased

### Added

- `depth_at_limit` in each squat rep (`openspotter.result.v1`, new field): the depth is so close to the
  limit that the same clip can land on either side of it. The skill says so.
- Review page (`web/review/`), in place of the trial page: choose a lift and a video on the phone and see
  the main fix, its cue and the call on each rep, in English and Spanish. Nothing is uploaded (ADR 0011).
  The video plays with the skeleton over it, or the skeleton alone, and tapping a rep goes to its bottom, or
  in a deadlift to its lockout or liftoff. If some rep could not be judged, it offers a second try with
  another method and keeps the better one.
  On the reps with faults, a clean rep of the same set is drawn over the lifter as a ghost, at the same
  point of the lift.
  At <https://santiagoavilez.github.io/openspotter/review/>.
- Landing page at <https://santiagoavilez.github.io/openspotter/>, in English and Spanish: what openspotter
  checks and what it cannot do, with a deadlift already analyzed to play. The judging table moved to
  <https://santiagoavilez.github.io/openspotter/judge/>; the calls saved in the browser stay.
- The review page and the landing demo show each rep in detail: good, to correct or not reliable, the seconds of
  each phase, the measured number of each fault next to its limit, and its joint marked on the video. A curve of the
  hip or the bar follows the video, and touching it goes there.
- The review page copies the result: a note of up to 140 characters to paste on the set in openGym, the same
  one the exporter writes, and a prompt for Claude with the measured numbers and no pictures.
- The review page saves each analysis in the browser, without its video (ADR 0012): open it again from the
  first screen, choose its video to see the skeleton over it, or delete it.
- `lockout_hold_s` in each deadlift rep (`openspotter.result.v1`, new field): the time held at the top, which
  `lower_s` includes.
- `reference_rep` in every result (`openspotter.result.v1`, new field): the clean rep to compare the ones
  with faults against, or null.

### Changed

- `torso_angle_change_early_deg` (deadlift) is now the most the torso tilts forward past the posture the
  lifter had settled in, so it is never negative. The limit of `hips_rise_first` is 8 deg instead of 10
  (`rules/deadlift.yaml` 0.2.0, draft).

### Fixed

- `bar_drift` counted a bar coming toward the lifter as drifting away, and could flag that rep. It now only
  measures how far the bar goes away from the lifter.
- `hips_rise_first` missed a quick hip shoot: one that started just before the bar moved, or that was over
  by 30% of the pull. The review page could then use that rep as the clean one.
- Two bench reps are no longer counted as one when the bar stops a little short of the lockout between
  them. The merged rep could also get a false `hips_off_bench`.

## 0.3.0 - 2026-12-27

### Added

- Judging table (`web/`): a page where coaches label clips with buttons and download the CSV files
  `evals/faults.py` reads. The videos stay in the browser (ADR 0010).
  In English and Spanish, at <https://santiagoavilez.github.io/openspotter/>.
  Made for phones first.
- Trial page (`web/trial/`): analyzes one clip in the phone's browser with the same Python core, and
  uploads nothing. At <https://santiagoavilez.github.io/openspotter/trial/>.
- Optional `time_s` column in `evals/labels.csv`.
- `no_lockout` in the deadlift result (`openspotter.result.v1`, new field): attempts where the bar
  moved but the lifter never stood up with it. They were left out without a word. Still not reps.
  Every deadlift result has the field, even when empty: a validator pinned to the 0.2.0 schema, which
  allows no unknown fields, rejects it. Use the schema of this version.

### Fixed

- openspotter no longer sends usage metrics to Google. MediaPipe 1.5.0, used until 0.2.0, sent them
  (never the video) and has no switch for it. It is now pinned to 0.10.33, the last release
  without them, with identical landmarks on the two clips compared.
  **Linux and Windows on ARM lose native support:** 0.2.0 installed there, this version does not.
- Squat and deadlift slowdown is measured against the fastest rep that can be judged, as in the
  bench. One badly tracked rep could turn the others into a 2700% slowdown.

## 0.2.0 - 2026-12-26

### Added

- `feedback` in the result (`openspotter.result.v1`, new field): one item per flag that fired,
  with its reps, worst value, limit, unit and cue, the flag on most reps first (ADR 0009). The
  first item is the main fix.
- Optional `cues` in `rules/*.yaml`, one per flag. Rules files without them still load.
- `openspotter analyze --format text`: a plain report (main fix, cue, each rep, reps not judged
  pointing to the protocol), from templates, no model. `--out` still writes the JSON. Default
  stays `json`.
- Bench press, filmed diagonally from the feet end (`--lift bench --view diagonal`): reps are
  counted and timed (descent, ascent, slowdown, pause on the chest). Two faults: `short_range`
  (bar travel under 75% of the set's median, so a set of only short reps is not flagged) and
  `hips_off_bench` (hips rise more than 0.25 torso lengths toward the shoulders, so a moving
  camera does not lift them). Lengths are in torso lengths. The pause on the chest is kept out
  of the descent and the ascent. `range_pct` is `null` when no rep of the set can be judged.
  Reps are not judged when the wrist (the bar) is poorly seen, or when the view is narrower than
  the diagonal (`view.min_width_ratio`, optional in `rules/*.yaml`; 0.35 for the bench, so a side
  view gets `wrong_view`). The keyframes and the overlay skip the frames the analysis dropped,
  and the slowdown is measured against the fastest rep that can be judged. Not
  measured from this view: elbow flare, bent wrists, an uneven bar, scapular retraction;
  horizontal bar movement is not a fault.
  Frames with a skeleton mirrored head to feet, or with the hips away from the bench (someone
  else tracked, the camera moving), are dropped and lower that rep's confidence. Rules in
  `rules/bench.yaml` (draft).
  Filming protocol in `protocol/bench-diagonal.md` (nobody else in frame). The skill takes
  bench videos, and the openGym exporter notes them on the bench press entry (`0025`, or its
  pause, wide and close-grip variants; incline and decline are left out).
- `untracked` in the bench result (new field, also in the text report): the stretches of a second
  or more where the lifter was not seen, so reps may be missing. A bench rep is not counted when
  less than half of its travel was really seen; before, following a spotter could make one up.

### Changed

- The Claude Code skill leads with `feedback[0]` and its cue instead of improvising a
  correction, and answers from the JSON alone. It no longer opens the keyframes on its own:
  they are full frames, every face in them included, so it opens them only when asked and
  after warning that they go to the model provider.
- The openGym exporter writes the note on the analysed set, not on the exercise: the main fix
  from `feedback` (what was flagged, on how many of the judged reps, the worst value against the
  limit, the cue), or "N of M reps judged, no flags" when nothing fired, in at most 140
  characters (the cue is shortened first, numbers are never cut). The set is `--set N` (working
  sets from 1, warm-ups skipped), else the only working set with a video, else the only done
  working set with the detected reps (among the filmed ones when several are); otherwise it
  stops and lists the sets. A note it wrote before is replaced; a note of the person's own is
  kept and the line goes after it, with the cue shortened or dropped to fit, otherwise nothing is
  written. Lengths are counted as openGym counts them (UTF-16). When no rep could be judged it exports nothing and says why.

### Fixed

- The openGym exporter no longer crashes when the set already has a note with half an emoji (cut
  at openGym's length limit), nor after saving a note the console cannot print.

## 0.1.1 - 2026-12-23

### Changed

- Rep counting eval labels count only reps that start inside the clip. The squat clip starts
  mid-rep, so its label is 3, not 4: 5 of 5 clips.
- The overlay draws the tracked path only during a rep and restarts it at each rep. Between reps
  the bar rests on the floor, the plate hides the wrist and its jitter drew a yellow scribble.
- The demo GIF shows the rep counter going from 1/3 reps to rep 2.
- `/openspotter:check` takes the lift from the message or the file name and only asks when
  neither names it. It no longer asks about the view: the tool flags other angles as `wrong_view`.

### Fixed

- Deadlift lockout time is the first frame where the torso is within 10° of its most upright angle
  in the rep, not the highest bar frame. The wrist landmark jumps up when the lowering starts, by
  an amount that changes with the CPU: on the sample video an Intel and an AMD machine put lockouts
  up to 1.2 s apart, which changed `pull_s`, `lower_s`, `pull_slowdown_pct` and `bar_drift` (and
  flipped a `bar_drift` flag). Pull times get shorter.
- README, ADR 0002 and AGENTS.md: the output is identical on the same machine, not across CPUs.

### Added

- Spanish README (`README.es.md`), with a language switch at the top of both READMEs.
- `docs/social-preview.png`, the image for the repository's social preview.
- README troubleshooting for the Windows `SSL certificate problem` when adding the marketplace.

## 0.1.0 - 2026-12-22

First release.

### Added

- Claude Code plugin and marketplace: `/openspotter:check` analyzes a video and explains the
  result rep by rep.
- Side-view back squat: depth, knee and torso angles, tempo and an ascent slowdown proxy.
- Side-view conventional deadlift: torso angle at liftoff, hips rising before the bar, bar drift
  (the wrist stands in for the bar) and tempo.
- `wrong_view` and `low_confidence` flags: those reps get no form verdict.
- `--keyframes` (one annotated JPG per rep) and `--overlay` (the whole video with the skeleton,
  tracked path and rep count).
- `openspotter.result.v1` JSON Schema (`openspotter schema`).
- Optional openGym exporter (`exporters/opengym.py`) that adds the form summary as a note on a
  logged session.
- Rep counting eval against hand counts (`evals/rep_count.py`): 4 of 5 real clips.
- ADRs for the product decisions (`docs/adr/`).

### Known limits

- Rules are drafts, not reviewed by coaches yet.
- No centimeters or m/s: everything is in thigh lengths.
- A rear-view squat clip misses one of its 4 reps; no side-view squat clip is in the eval yet.
- A camera that drifts steadily faster than about 0.02 thigh lengths/s still loses reps.
