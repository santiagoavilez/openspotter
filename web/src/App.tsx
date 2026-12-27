import { useEffect, useRef, useState } from "react";
import { type Clip, pickClips } from "./clips";
import { ClipList } from "./components/ClipList";
import { ClipPicker } from "./components/ClipPicker";
import { Export } from "./components/Export";
import { Player } from "./components/Player";
import { Verdict } from "./components/Verdict";
import { Welcome } from "./components/Welcome";
import { addRep, type ClipLabels, EMPTY, repAt } from "./labels";
import { load, onOtherTabSave, type Saved, save } from "./storage";

export function App() {
  const [saved, setSaved] = useState(load);
  const [clips, setClips] = useState<Clip[]>([]);
  const [current, setCurrent] = useState("");
  const [selected, setSelected] = useState<number | null>(null);
  const [notice, setNotice] = useState("");
  const video = useRef<HTMLVideoElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  // Every save writes all the labels, so a tab with an old copy would erase another tab's work.
  useEffect(() => onOtherTabSave(() => setSaved(load())), []);

  const update = (next: Saved) => {
    setSaved(next);
    if (!save(next)) {
      setNotice("This browser is not keeping your calls. Download them before closing the page.");
    }
  };
  const labels = (clip: Clip): ClipLabels => saved.clips[clip.id] ?? { ...EMPTY, lift: clip.guess };

  const pick = async (files: File[]) => {
    let picked: Awaited<ReturnType<typeof pickClips>>;
    try {
      picked = await pickClips(files);
    } catch {
      setNotice("Some videos could not be read. If they are in the cloud, download them first.");
      return;
    }
    const first = picked.clips[0];
    setNotice(
      picked.repeated.length > 0
        ? `Left out, because the name is in more than one folder: ${picked.repeated.join(", ")}`
        : first || files.length === 0
          ? ""
          : "No videos in there.",
    );
    if (!first) return;
    setClips(picked.clips);
    setCurrent((picked.clips.find((c) => !labels(c).done) ?? first).name);
    setSelected(null);
  };

  const clip = clips.find((c) => c.name === current);
  const alert = notice && (
    <p role="alert" className="border-b border-plate/40 bg-plate/10 px-6 py-2 text-plate">
      {notice}
    </p>
  );
  if (!clip) {
    return (
      <>
        {alert}
        <Welcome onPick={pick} />
      </>
    );
  }

  const now = labels(clip);
  const change = (next: ClipLabels) =>
    update({ ...saved, clips: { ...saved.clips, [clip.id]: next } });
  const select = (index: number | null) => {
    setSelected(index);
    const rep = index === null ? undefined : now.reps[index];
    if (rep && video.current) {
      video.current.pause();
      video.current.currentTime = rep.time;
    }
  };
  const mark = () => {
    const time = video.current?.currentTime ?? 0;
    const next = addRep(now, time);
    change(next);
    setSelected(repAt(next, time));
  };
  const finished = clips.filter((c) => labels(c).done).length;

  return (
    <>
      {alert}
      <header className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-rail px-4 py-3 lg:px-6">
        <h1 className="font-display text-2xl font-bold tracking-tight uppercase">
          openspotter <span className="text-dust">judging table</span>
        </h1>
        <p className="text-dust tabular-nums">
          {finished} of {clips.length} clips finished
        </p>
        <div className="ml-auto flex gap-2">
          <ClipPicker folder className="btn" onPick={pick}>
            Change folder
          </ClipPicker>
          <button type="button" className="btn-main" onClick={() => dialog.current?.showModal()}>
            Hand in
          </button>
        </div>
      </header>
      <main className="grid gap-6 p-4 lg:grid-cols-[15rem_minmax(0,1fr)_20rem] lg:p-6">
        <ClipList
          clips={clips}
          labels={labels}
          current={current}
          onSelect={(name) => {
            setCurrent(name);
            setSelected(null);
          }}
        />
        <Player
          key={clip.id}
          file={clip.file}
          video={video}
          reps={now.reps}
          selected={selected}
          onMark={mark}
          onSelect={select}
        />
        <Verdict clip={now} selected={selected} onSelect={select} onChange={change} />
      </main>
      <Export
        dialog={dialog}
        coachId={saved.coachId}
        clips={Object.fromEntries(clips.map((c) => [c.name, labels(c)]))}
        onCoachId={(coachId) => update({ ...saved, coachId })}
      />
    </>
  );
}
