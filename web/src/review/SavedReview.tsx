import { useState } from "react";
import { ClipPicker } from "../components/ClipPicker";
import { useCopy, useLanguage } from "../language";
import { compareClips, identify } from "./identity";
import { Results } from "./Results";
import type { SavedAnalysis } from "./saved";
import { Warning } from "./Warning";

type Clip = { at: "missing" } | { at: "other" } | { at: "shown"; file: File; sure: boolean };

/** An analysis from another day. Its video was not kept: choosing it again puts the skeleton over it. */
export function SavedReview({ saved: { savedAt, clip, analysis } }: { saved: SavedAnalysis }) {
  const t = useCopy().review.saved;
  const language = useLanguage();
  const [state, setState] = useState<Clip>({ at: "missing" });
  const choose = async (file: File) => {
    const match = compareClips(clip, await identify(file));
    setState(match === "other" ? { at: "other" } : { at: "shown", file, sure: match === "same" });
  };
  const date = new Intl.DateTimeFormat(language, { dateStyle: "long", timeStyle: "short" });
  return (
    <Results analysis={analysis} file={state.at === "shown" ? state.file : null}>
      <p className="wrap-anywhere text-dust">
        {date.format(savedAt)}. {clip.name}
      </p>
      {state.at === "other" && <Warning>{t.otherClip}</Warning>}
      {state.at === "shown" && !state.sure && <Warning>{t.likelyClip}</Warning>}
      {state.at !== "shown" && (
        <div className="grid gap-2">
          <ClipPicker
            folder={false}
            multiple={false}
            className="btn-main py-3 text-center text-lg"
            onPick={([file]) => {
              if (file) void choose(file);
            }}
          >
            {t.chooseClip}
          </ClipPicker>
          <p className="text-sm text-dust">{t.chooseClipMeans}</p>
        </div>
      )}
    </Results>
  );
}
