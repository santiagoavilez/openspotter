# 0012. Analyses are saved in the browser, without their video

Status: accepted

## Context

An analysis takes minutes on a phone, and its result was lost when the page closed.

## Decision

The review page saves each analysis by itself in the browser's IndexedDB: the result, the skeleton and the
clip's name, length and fingerprint. Never the video. The first screen lists them, to open or delete.

A saved analysis opens with its verdict, its curve and its reps. To see it over the picture, the clip is
chosen again. It is the same one if its fingerprint matches. If only the length matches, the page shows it
and says it may be another video, because a phone may convert a video when it is picked. If neither matches,
the skeleton is not drawn.

## Alternatives

- **Keeping the video too:** nothing to choose again, but clips weigh hundreds of MB, browsers limit the
  space, and a video of people would stay where its owner may not expect it (ADR 0003).
- **localStorage,** as the judging table does: a few MB for everything, and one skeleton can take a good
  part of them.
- **An account and a server:** it would reach every device, but ADR 0003 turned servers down.
- **A Save button:** one more thing to forget after minutes of waiting.

## Consequences

- They live in one browser. It can delete them: the page asks it not to, and says that it may.
- When the browser refuses to save, the result is still shown, with a notice.
- An old analysis keeps the numbers and the rules of its day: it is not computed again.
- A change in what is saved needs a new version of the database that can read the old ones.
