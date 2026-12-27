import type { Clip } from "../clips";
import type { ClipLabels } from "../labels";
import { useCopy } from "../language";
import { ClipPicker } from "./ClipPicker";

export function ClipList({
  clips,
  labels,
  current,
  onSelect,
  onAdd,
}: {
  clips: Clip[];
  labels: (clip: Clip) => ClipLabels;
  current: string;
  onSelect: (name: string) => void;
  onAdd: (files: File[]) => void;
}) {
  const { list, lifts } = useCopy();
  return (
    <nav
      aria-label={list.label}
      className="flex min-w-0 items-center gap-2 lg:flex-col lg:items-stretch"
    >
      <ul className="flex min-w-0 gap-2 overflow-x-auto p-1 lg:max-h-[calc(100dvh-11rem)] lg:flex-col lg:overflow-y-auto">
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
                  <span>{lift ? lifts[lift] : list.chooseLift}</span>
                  <span className={done ? "font-semibold text-plate" : ""}>
                    {done ? list.finished : reps.length > 0 ? list.marked(reps.length) : list.toDo}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <ClipPicker folder={false} className="shrink-0 btn text-center max-lg:w-24" onPick={onAdd}>
        {list.add}
      </ClipPicker>
    </nav>
  );
}
