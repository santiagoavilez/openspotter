# openspotter

**English** | [Español](README.es.md)

Open-source AI spotter: rep-by-rep lifting form checks from a phone video, as a Claude Code plugin.

![Deadlift form check: skeleton, bar path and rep counter](docs/demo.gif)

Try it on your phone, with nothing to install: <https://santiagoavilez.github.io/openspotter/>. The
video is analyzed in the browser and is not uploaded.

## Install

Requires [uv](https://docs.astral.sh/uv/getting-started/installation/).
Runs on Windows and Linux (x86-64) and on Macs with Apple silicon. Not on Linux or Windows on ARM:
see [MediaPipe version](#mediapipe-version).

From the marketplace:

```bash
claude plugin marketplace add santiagoavilez/openspotter
claude plugin install openspotter@openspotter
```

Or in one step, on Claude Code 2.1.275 or later:

```
/plugin install openspotter --marketplace santiagoavilez/openspotter
```

Or clone it and load it directly:

```bash
git clone https://github.com/santiagoavilez/openspotter
cd openspotter
claude --plugin-dir .
```

Then, in Claude Code, share a video: `/openspotter:check path/to/squat.mp4`.
The first run installs dependencies and downloads the pose model, so it takes a few minutes.

Supported: back squat and conventional deadlift, both from the side, and the flat bench press,
diagonally from the feet end. Film it following [protocol/squat-side.md](protocol/squat-side.md),
[protocol/deadlift-side.md](protocol/deadlift-side.md) or
[protocol/bench-diagonal.md](protocol/bench-diagonal.md).

### Troubleshooting

**`SSL certificate problem: unable to get local issuer certificate` when adding the marketplace
(Windows).** Git is using its own certificate list instead of the Windows one, which fails on
networks where an antivirus or proxy inspects HTTPS. Make Git use the Windows certificate store,
check that it can reach GitHub, then add the marketplace again:

```powershell
git config --global http.sslBackend schannel
git ls-remote https://github.com/santiagoavilez/openspotter.git
```

Do not turn off `http.sslVerify`: that disables HTTPS checks for every repository. The SSH error
printed next to it only means that the machine has no SSH key for GitHub; HTTPS is enough.

## Try it without filming

Download a sample side-view deadlift (the author: 3 reps and one failed attempt; background blurred,
metadata and audio removed) and check it:

```bash
curl -LO https://github.com/santiagoavilez/openspotter/releases/download/v0.1.0/deadlift-side.mp4
```

```
/openspotter:check deadlift-side.mp4
```

Or with the CLI, from a clone: `uv run openspotter analyze deadlift-side.mp4 --lift deadlift --view side`.
It should find 3 reps, lifting off at 0.8 s, 6.7 s and 13.0 s, and list the failed attempt as
`no_lockout`, not as a rep.

## How it works

```mermaid
flowchart LR
    V[Phone video] --> P[Pose<br/>MediaPipe]
    P --> R[Reps<br/>hip-height state machine]
    R --> M[Metrics<br/>angles, depth, tempo]
    M --> RU[Rules<br/>rules/squat.yaml]
    RU --> J[JSON<br/>openspotter.result.v1]
    J --> C[Coach<br/>Claude Code skill]
```

The Python core does all the measuring and is deterministic: on the same machine, the same video
with the same rules always gives the same JSON. On a different CPU, MediaPipe places the landmarks
slightly differently, so the numbers can shift a little (the rep count and liftoff times matched
between an Intel and an AMD machine). Claude only explains those numbers. You can also use the CLI
on its own, from a clone:

```bash
uv run openspotter analyze squat.mp4 --lift squat --view side --keyframes ./tmp
uv run openspotter analyze deadlift.mp4 --lift deadlift --view side --overlay ./tmp/overlay.mp4
uv run openspotter analyze deadlift.mp4 --lift deadlift --view side --format text --out result.json
uv run openspotter analyze bench.mp4 --lift bench --view diagonal --keyframes ./tmp
uv run openspotter schema   # prints the result JSON Schema
```

`--format text` prints a plain report instead of the JSON: the main fix with its cue, then each
rep. It comes from templates, with no model and no subscription. `--out FILE` always writes the
JSON, so both can come from one run:

```
Deadlift, side view: 3 reps (draft limits, not reviewed by coaches)
Main fix: hips rose first on reps 2 and 3 (worst 14 deg, limit 8)
  Cue: Chest and hips up together.
Rep 1  ok
Rep 2  hips_rise_first (14 deg)
Rep 3  hips_rise_first (12 deg)
```

`--keyframes DIR` writes one annotated JPG per rep (squat and bench bottom, deadlift liftoff).
`--overlay FILE.mp4` writes the whole video with the skeleton, the tracked path (hip for the
squat, bar for the deadlift and the bench, drawn only during a rep and restarted at each one)
and the rep in progress. Use it to check the detection by eye. It is an MP4 at the source resolution, so a 4K clip gives a large file.

Exit codes: `0` success, `2` invalid input, `3` nobody detected, `4` the pose model could not be
downloaded or verified (first run without network). The JSON is written before the
keyframes and the overlay: if one of those fails, the exit code is `2` but the analysis is already
out. `--out` and `--overlay` refuse to overwrite the input video.

### Rep detection

The hip height is normalized by the thigh length (median hip-knee distance over the video),
smoothed with a 0.2 s moving average and measured from standing height, found over a
centered 10 s window rather than the whole video, so a camera that drifts slowly does not lose
reps. A hysteresis state machine goes up → descending → bottom → ascending → up:

| Threshold | Value (thigh lengths) |
|---|---|
| Rep starts when the hip drops below standing by | 0.25 |
| Rep ends when the hip is back within | 0.10 |
| or turns back down, or the video ends, after coming back within (not in the deadlift) | 0.30 |
| Descending switches to ascending after rising from the bottom by | 0.10 |
| Minimum travel to count as a rep | 0.5 |
| Minimum rep duration | 0.6 s |
| Window for the rest position | 10 s |

Detection only starts once the lifter is seen standing, so unracking, walking out and a video
that starts mid-rep are not counted.

### Deadlift

MediaPipe has no bar landmark, so the **wrist stands in for the bar**. The same state machine runs
on the bar rising from the floor (rest position: bar on the floor; peak: lockout). Liftoff is the
first frame where the bar rises faster than 0.5 thigh lengths/s: slower movement is setup, when
the wrist creeps up while the hips set.
A rep only counts if the torso gets within 30° of vertical at some point (lockout): a failed
attempt moves the bar but leaves the lifter bent over it, so it is listed in `no_lockout` with its
times and not in `reps`. If its landmarks are too poor to judge, or the lifter was not seen in
every frame, it is left out. Lockout time is the first frame where the
torso is within 10° of its most upright angle in the rep, not the highest bar frame: the wrist
landmark jumps up when the lowering starts, by an amount that changes with the CPU.

| Metric | Meaning |
|---|---|
| `torso_angle_liftoff_deg` | shoulder-hip line against the vertical, at liftoff |
| `torso_angle_change_early_deg` | the most the torso tilts forward past the posture the lifter had settled in, from half a second before liftoff to the first 30% of the bar rise (smoothed over 0.2 s). 0 when it only comes up, large when the hips rise before the bar (`hips_rise_first` above 8°) |
| `bar_drift` | the farthest the wrist goes away from the lifter during the pull, from liftoff, in thigh lengths; 0 when it only comes closer (`bar_drift` above 0.25) |
| `pull_s`, `lower_s`, `pull_slowdown_pct` | tempo and a fatigue proxy |
| `lockout_hold_s` | the part of `lower_s` the bar stays at the top, until it comes down a tenth of its height there |

Both limits are drafts in `rules/deadlift.yaml`. Dropping the hips and bringing them
back to where they were as the pull starts is settling, not a fault.

### Bench press

Filmed diagonally from the feet end (a side view hides the arm behind the plates at the bottom).
The wrist stands in for the bar again, measured from the hip in **torso lengths** (shoulder-hip),
which cancels a camera that pans. The rest position is the bar locked out over the chest; a rep
counts once the bar travels at least 0.35 torso lengths. The unrack and the rerack are not
counted. MediaPipe sometimes flips the skeleton head to feet or jumps to a spotter or someone in
the background, and before the set the lifter is still sitting up: frames where the torso turns more
than 30° from where it points for most of the set, or the hips jump more than 0.75 torso lengths, are
dropped, and reps with many of them get `low_confidence`. A rep is not counted when less than half
of its travel was really seen. Stretches of a second or more without the
lifter are listed in `untracked`: reps in there may be missing. Because the wrist
is the bar, a rep also gets `low_confidence` when the wrist alone is poorly seen. The keyframes
and the overlay skip the dropped frames too, and `ascent_slowdown_pct` is measured against the
fastest rep that can be judged.

| Metric | Meaning |
|---|---|
| `range_pct` | bar travel as a percentage of the set's median travel (`short_range` below 75%); `null` when no rep of the set can be judged |
| `hip_rise` | how far the hips rise toward the shoulders during the rep, in torso lengths (`hips_off_bench` above 0.25) |
| `bottom_pause_s` | unbroken time with the bar on the chest (within 0.05 torso lengths of the bottom); measured, not a fault |
| `descent_s`, `ascent_s`, `ascent_slowdown_pct` | tempo and a fatigue proxy; the pause is in neither the descent nor the ascent |

`range_pct` compares each rep with the rest of the set, because the camera angle changes how much
travel the image shows: if every rep is short, none is flagged. Hips rising also lengthen the
measured travel, so a rep with both faults may show only `hips_off_bench`. Horizontal bar movement
is not a fault. Elbow flare, wrist position, an uneven bar and shoulder blade position are not
measured. Both limits are drafts in `rules/bench.yaml`, and no recorded clip has either fault yet.

### MediaPipe version

`mediapipe==0.10.33`, the last release that does not send usage metrics to Google. Later ones do
([never the video](https://github.com/google-ai-edge/mediapipe/issues/6291)) and have no switch for
it. openspotter 0.2.0 and earlier used 1.5.0, which sends them: update to stop it. The landmarks were
identical in both versions on the two clips compared. This release has no build for Linux or Windows
on ARM.

It is pinned to keep the output deterministic too. MediaPipe depends on `opencv-contrib-python`, so
openspotter uses that build instead of `opencv-python` (both install `cv2` and clash).

The `pose_landmarker_full` model is downloaded on first use to `~/.cache/openspotter/models/`
and checked against a pinned SHA-256. It is never committed.

## Design decisions

The product decisions and their tradeoffs are recorded in [docs/adr](docs/adr/README.md).

## Privacy

The video is processed locally and is never uploaded. The only download is the pose model.
The Claude Code skill answers from the JSON alone. It writes the annotated keyframes (one JPG per
rep) to a local temp dir but does not open them unless you ask. Before opening them it warns you
that they are full frames, every face in them included, and that they will be sent to the model
provider like any image you share in a chat.

## Limitations

- **Depth is approximate.** The MediaPipe hip landmark is the hip joint, not the hip crease.
- **No spinal flexion detection.** The torso is a single shoulder-hip line.
- **No centimeters or m/s.** Without a real-world scale, everything is relative to the thigh length.
- **The deadlift bar is the wrist.** Bar drift and timing are approximate.
- **Squat and deadlift from the side, bench diagonally** for now. Another view distorts the
  numbers, so those reps get the `wrong_view` flag and no verdict. It is detected from how far apart the left
  and right shoulders and hips are, relative to the torso (`view_width_ratio`): they overlap from
  the side. The 0.3 limit is a draft: a rear 3/4 view measured 0.41 and a back view 0.55. The
  bench accepts 0.35 to 0.8: diagonal reps measured 0.40 to 0.63 and side-view reps 0.18 to 0.31.
- **One person in frame.** openspotter tracks one person; with a spotter or someone in the
  background it can follow the wrong one, mostly on the bench.
- **Draft thresholds.** `rules/*.yaml` have not been reviewed by coaches yet
  ([CONTRIBUTING.md](CONTRIBUTING.md)).

## Not medical advice

openspotter gives feedback on form. It does not diagnose anything and makes no promises about
injuries. If something hurts, see a qualified professional.

## Roadmap

- **M1:** ~~overlay video (skeleton, hip path and rep number)~~ (done: `--overlay`), ~~the demo GIF~~ (done).
  Plate detection for real scale (45 cm), centimeters, bar path and m/s.
- **M2:** ~~side-view deadlift (back angle at liftoff, bar drift, hips rising before the bar)~~
  (done) and ~~bench press from a diagonal view~~ (done). Front-view squat (knees caving in, hip
  shift).
- **M3, evals with coaches:** ~~a page to label clips with buttons~~ (done: [`web/`](web/README.md)), inter-coach agreement, precision and recall per fault, and a baseline
  against Claude Code alone, without the plugin. The numbers go in this README.
- **M4:** optional openGym exporter (`exporters/opengym.py`, with a Workouts token). The core
  stays untouched. Log the session in openGym as usual, film a set, and later put its main fix
  on that set as its note, for example `openspotter: hips rose first on 2 of 3 reps (worst 14°,
  draft limit 8°). Cue: Chest and hips up together.`; weights and reps stay as logged. The set
  is `--set N` (working sets from 1, warm-ups skipped), else the only working set with a video,
  else the only done one with the detected reps; otherwise it lists the sets and asks. A note of
  your own is never overwritten: the line goes after it, with the cue shortened to fit in 140
  characters, and nothing is written if even that does not fit. The
  video never leaves
  your machine: the exporter reads the part of your profile the token may see from the openGym
  server you name and writes it back there with the note added (`https://` unless the server is
  on this machine):
  `uv run --env-file .env python -m exporters.opengym result.json [--date YYYY-MM-DD] [--set N]`
  with `OPENGYM_TOKEN` (and optionally `OPENGYM_URL`, default `http://localhost:8080`) in a `.env`
  copied from `.env.example`; latest session by default, `--exercise ID` for a custom exercise.
- **M5:** publish to PyPI to install with `uv tool install openspotter`. The rules files have to
  ship inside the package first: today they are read from the repository, so only a clone works.

## License

[MIT](LICENSE)
