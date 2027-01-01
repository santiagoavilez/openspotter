# Web app

Three pages: the [landing page](#landing-page) at the root, the judging table (`judge/`), described first,
and [the review of a clip](#reviewing-a-clip) (`review/`).

## Judging table

A page where coaches label clips with buttons instead of writing a CSV. It runs entirely in the
browser: the videos are read from the computer and never sent. The built page carries a policy
(`vite.config.ts`) that makes the browser block any connection.

Live at <https://santiagoavilez.github.io/openspotter/judge/>, in English and Spanish. CI publishes it from
`main` once the web jobs pass.

React, Vite, Tailwind and strict TypeScript.

```bash
npm ci
npm run dev      # http://localhost:5173
npm test
npx playwright install chromium firefox webkit   # once, before the first test:e2e
npm run test:e2e # uses the built page in the three browsers (no WebKit on Windows: it plays no video)
npm run format:fix && npm run lint && npm run typecheck   # what CI checks
npm run build    # static files in dist/, for any static host
npm run types    # after a change in schemas/result.v1.json
```

## For coaches

1. Open [the page](https://santiagoavilez.github.io/openspotter/judge/), on a phone or a computer, and
   choose the clips you were sent. Keep the file names: on a phone, choose them from the Files app,
   because the gallery changes them.
2. Mark each rep (the button, or `M`), then tap the faults you saw. No fault means a white light.
3. **+ Add video** brings in another clip and keeps the ones you have. One chosen by mistake can be
   taken off the list while it is not finished; the file is not touched.
4. Finish each clip, press **Hand in** and send both files back. They cover the open clips only.

Keys: `space` play, `←` `→` one frame, `M` mark a rep, `1` to `3` faults of the selected rep.
Your calls are kept in this browser if you close the page; choose the clips again to go on.

## Reviewing a clip

`review/` is the page at <https://santiagoavilez.github.io/openspotter/review/>, for someone who
lifts: choose the lift and a video, keep only the set to wait less, and it shows the main fix, its cue and the call on each rep. It
analyzes the clip on the device, phones included, which takes several times the length of the clip
(ADR 0011). The judging table does not link to it, because labels must not be influenced by what
openspotter detects.

It runs the core's own Python (`src/openspotter/`, `rules/`) in the browser with Pyodide, and MediaPipe's
web version for the pose. `scripts/page-assets.mjs` puts them next to the page before `dev` and `build`,
about 40 MB checked by hash, so the page only talks to the host that serves it. MediaPipe also tries to
send usage metrics to Google (never the video) and has no switch for it: the page's policy blocks that in
the build, but not under `npm run dev`.

The result can be copied as a note for openGym (`note.ts`; `tests/opengym_notes.json` keeps it equal to the
exporter's) or as a prompt for Claude (`prompt.ts`, which takes the meaning of each number from the schema).

## Landing page

`index.html` and `src/landing/`: what openspotter does, its limits and a demo, at
<https://santiagoavilez.github.io/openspotter/>. The demo draws a saved result (`demo.json`) with the review
page's own components, so nothing is analyzed there. It plays by itself once (`useTour.ts`) and stops
at the fault; with reduced motion it is still from the start. Its clip is never committed: `scripts/page-assets.mjs`
downloads it from a release, checked by hash. To change it, analyze the new clip on the review page, save the
result and the track, upload the clip and update the hash.

## Where things are

- `src/types/result.ts` is generated from the core's Pydantic models. Do not edit it.
- `src/copy.ts`: every text, in both languages. A new fault in the core fails the type check until it
  has a button here. `src/language.tsx` picks the language and remembers it.
- `src/labels.ts`: reps, faults per lift and the CSV files, which are the same in both languages.
- `src/storage.ts`, `src/clips.ts`: saved labels and picked files. `src/shortcuts.ts`: the keys.
- `src/review/`: the review page. `analyze.ts` turns a clip into the core's result, `calls.ts` decides what
  to say about it and `Results.tsx` draws it, wherever the result was computed. `track.ts` finds the frame on
  screen: a phone's video has no steady rate, so it keeps the real time of each one. `saved.ts` keeps the
  analyses in IndexedDB and `identity.ts` tells whether a chosen file is the clip of one.
- `e2e/`: the browser tests. `clip.ts` is a synthetic clip kept as text.
- `src/components/`: the interface. `Player.tsx` is shared by both pages and knows nothing about
  labels or detections, only marks on a timeline.
