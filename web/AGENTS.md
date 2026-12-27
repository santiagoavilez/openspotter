# web/: rules for agents

The project's rules are in `../AGENTS.md`. These are the ones only the web app needs.

## Phones first

- Design and test at phone width first, then widen with `sm:` and `lg:`. Most people never open it on a
  computer.
- Everything works by touch: targets of 44 px or more, nothing that depends on hover or a keyboard.
  Shortcuts are an extra.
- Phones are short of memory, video decoders and battery: free videos, models and object URLs when done,
  and never hold a whole clip's frames.
- Browsers on phones stop pages, drop videos and refuse storage. Show what happened and how to go on.

## Types

- Never `any`, `!`, `@ts-ignore` or `eslint-disable`. For outside data use `unknown` and check it.
- `as` only at an edge where the type cannot be known (a form, Python's JSON), never to silence an error.
- Model states as unions (`{ at: "working"; step } | { at: "failed"; message }`), not as loose booleans.
- `src/types/result.ts` is generated. Derive from it (`ResultV1["lift"]`) instead of writing its values again.

## React and structure

- Logic goes in plain `.ts` modules with no React, tested with Vitest. Components only draw and pass
  events on.
- One component, one job. When it grows a second one, split it.
- State lives in the lowest component that needs it. What can be computed is not state. An effect is only
  for something outside React.
- Reuse `src/components/`, the `btn` and `light-*` utilities and the theme colors in `index.css`. No loose
  colors.
- No new dependency without asking. The browser and React usually have it.

## Texts, privacy and access

- Every text goes in `src/copy.ts`, in English and Spanish, and talks about form.
- The judging table never shows or links to what openspotter detects: it would influence the labels.
- Nothing leaves the device. The page's policy in `vite.config.ts` enforces it: do not loosen it.
- Real buttons, labels and headings. Color is never the only sign: say it in words too.

## Before finishing

`npm run format:fix && npm run lint && npm run typecheck && npm test && npm run build`, then
`npm run test:e2e`, which runs on an emulated phone too. Look at the page at 360 px wide.
