import { type RefObject, useId } from "react";
import { type ClipLabels, labelsCsv, repCountsCsv } from "../labels";

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000); // after the browser has read it
}

export function Export({
  dialog,
  coachId,
  clips,
  onCoachId,
}: {
  dialog: RefObject<HTMLDialogElement | null>;
  coachId: string;
  /** The clips of the open folder, by file name. */
  clips: Record<string, ClipLabels>;
  onCoachId: (id: string) => void;
}) {
  const id = useId();
  const all = Object.values(clips);
  const done = all.filter((c) => c.done).length;
  const open = all.filter((c) => !c.done && c.reps.length > 0).length;
  const ready = done > 0 && coachId !== "";
  return (
    <dialog
      ref={dialog}
      aria-labelledby={`${id}-title`}
      className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-xl border border-rail bg-stand p-6 text-chalk backdrop:bg-black/70"
    >
      <h2 id={`${id}-title`} className="font-display text-4xl font-bold uppercase">
        Hand in your calls
      </h2>
      <p className="mt-2 text-dust">
        {done} {done === 1 ? "clip" : "clips"} finished.
        {open > 0 && ` ${open} still open and left out: finish them first to include them.`}
      </p>
      <label className="mt-5 block font-semibold" htmlFor={`${id}-coach`}>
        Your code
      </label>
      <input
        id={`${id}-coach`}
        value={coachId}
        placeholder="coach-a"
        aria-describedby={`${id}-hint`}
        onChange={(e) => onCoachId(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
        className="mt-1 w-full rounded-md border border-rail bg-hall p-2"
      />
      <p id={`${id}-hint`} className="mt-1 text-sm text-dust">
        The one you were given. Not your name: the files may be published.
      </p>
      <p className="mt-5">Download both files and send them back:</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          className="btn-main"
          disabled={!ready}
          onClick={() => download(`labels-${coachId}.csv`, labelsCsv(clips, coachId))}
        >
          1. Labels
        </button>
        <button
          type="button"
          className="btn-main"
          disabled={!ready}
          onClick={() => download(`rep_counts-${coachId}.csv`, repCountsCsv(clips))}
        >
          2. Rep counts
        </button>
        <button type="button" className="btn ml-auto" onClick={() => dialog.current?.close()}>
          Close
        </button>
      </div>
    </dialog>
  );
}
