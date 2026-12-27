# Judging table

A page where coaches label clips with buttons instead of writing a CSV. It runs entirely in the
browser: the videos are read from the computer and never sent. The built page carries a policy
(`vite.config.ts`) that makes the browser block any connection.

Live at <https://santiagoavilez.github.io/openspotter/>, in English and Spanish. CI publishes it from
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

1. Open [the page](https://santiagoavilez.github.io/openspotter/), on a phone or a computer, and
   choose the clips you were sent. Keep the file names: on a phone, choose them from the Files app,
   because the gallery changes them.
2. Mark each rep (the button, or `M`), then tap the faults you saw. No fault means a white light.
3. **+ Add video** brings in another clip and keeps the ones you have. One chosen by mistake can be
   taken off the list while it is not finished; the file is not touched.
4. Finish each clip, press **Hand in** and send both files back. They cover the open clips only.

Keys: `space` play, `←` `→` one frame, `M` mark a rep, `1` to `3` faults of the selected rep.
Your calls are kept in this browser if you close the page; choose the clips again to go on.

## Phone trial

`trial/` is a second page, at <https://santiagoavilez.github.io/openspotter/trial/>. It analyzes one clip
on the device to find out whether a phone can do it: how long it takes, and whether the reps match the
command line. It is an experiment for the review app, not for coaches, and nothing links to it.

It runs the core's own Python (`src/openspotter/`, `rules/`) in the browser with Pyodide, and MediaPipe's
web version for the pose. `scripts/trial-assets.mjs` puts them next to the page before `dev` and `build`,
about 40 MB checked by hash, so the page only talks to the host that serves it. MediaPipe also tries to
send usage metrics to Google (never the video) and has no switch for it: the page's policy blocks that in
the build, but not under `npm run dev`.

## Where things are

- `src/types/result.ts` is generated from the core's Pydantic models. Do not edit it.
- `src/copy.ts`: every text, in both languages. A new fault in the core fails the type check until it
  has a button here. `src/language.tsx` picks the language and remembers it.
- `src/labels.ts`: reps, faults per lift and the CSV files, which are the same in both languages.
- `src/storage.ts`, `src/clips.ts`: saved labels and picked files. `src/shortcuts.ts`: the keys.
- `src/trial/`: the trial page. `analyze.ts` turns a clip into the core's result.
- `e2e/`: the browser tests. `clip.ts` is a synthetic clip kept as text.
- `src/components/`: the interface. `Player.tsx` knows nothing about labels beyond the rep marks.
