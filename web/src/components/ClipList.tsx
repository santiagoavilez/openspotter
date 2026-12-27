import type { Clip } from "../clips";
import type { ClipLabels } from "../labels";

export function ClipList({
  clips,
  labels,
  current,
  onSelect,
}: {
  clips: Clip[];
  labels: (clip: Clip) => ClipLabels;
  current: string;
  onSelect: (name: string) => void;
}) {
  return (
    <nav aria-label="Clips" className="min-w-0">
      <ul className="flex gap-2 overflow-x-auto p-1 lg:max-h-[calc(100dvh-7rem)] lg:flex-col lg:overflow-y-auto">
        {clips.map((clip) => {
          const { lift, reps, done } = labels(clip);
          const active = clip.name === current;
          return (
            <li key={clip.name} className="w-52 shrink-0 lg:w-auto">
              <button
                type="button"
                aria-current={active}
                onClick={() => onSelect(clip.name)}
                className={`w-full rounded-md border px-3 py-2 text-left transition-colors ${
                  active ? "border-plate bg-stand" : "border-transparent hover:bg-stand"
                }`}
              >
                <span className="block truncate font-semibold" title={clip.name}>
                  {clip.name}
                </span>
                <span className="flex justify-between gap-2 text-sm text-dust">
                  <span>{lift ?? "choose a lift"}</span>
                  <span className={done ? "font-semibold text-plate" : ""}>
                    {done ? "finished" : reps.length > 0 ? `${reps.length} marked` : "to do"}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
