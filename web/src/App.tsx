import { useEffect, useRef, useState } from "react";
import { type Clip, lostName, pickClips } from "./clips";
import { ClipList } from "./components/ClipList";
import { ClipPicker, TOUCH } from "./components/ClipPicker";
import { Export } from "./components/Export";
import { clock, Player, type PlayerControls } from "./components/Player";
import { Verdict } from "./components/Verdict";
import { Welcome } from "./components/Welcome";
import type { Notice } from "./copy";
import { addRep, type ClipLabels, EMPTY, repAt } from "./labels";
import { LanguageButton, useCopy } from "./language";
import { load, onOtherTabSave, type Saved, save } from "./storage";

export function App() {
  const t = useCopy();
  const [saved, setSaved] = useState(load);
  const [clips, setClips] = useState<Clip[]>([]);
  const [current, setCurrent] = useState("");
  const [selected, setSelected] = useState<number | null>(null);
  const [notice, setNotice] = useState<{ kind: Notice; names?: string } | null>(null);
  const player = useRef<PlayerControls>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  // Every save writes all the labels, so a tab with an old copy would erase another tab's work.
  useEffect(() => onOtherTabSave(() => setSaved(load())), []);

  const update = (next: Saved) => {
    setSaved(next);
    if (!save(next)) {
      setNotice({ kind: "notSaved" });
    }
  };
  const labels = (clip: Clip): ClipLabels => saved.clips[clip.id] ?? { ...EMPTY, lift: clip.guess };

  const pick = async (files: File[], adding = false, taken: string[] = []) => {
    let picked: Awaited<ReturnType<typeof pickClips>>;
    try {
      picked = await pickClips(files);
    } catch {
      setNotice({ kind: "unreadable" });
      return;
    }
    const first = picked.clips[0];
    setNotice(
      picked.repeated.length > 0
        ? { kind: "repeated", names: picked.repeated.join(", ") }
        : taken.length > 0
          ? { kind: "taken", names: taken.join(", ") }
          : picked.clips.some(lostName)
            ? { kind: "renamed" }
            : first || files.length === 0
              ? null
              : { kind: "noVideos" },
    );
    if (!first) return;
    // Onto the list as it is now: another pick may have ended while these files were read.
    setClips((now) => {
      const kept = adding ? now : [];
      const fresh = picked.clips.filter((c) => !kept.some((k) => k.name === c.name));
      return [...kept, ...fresh].sort((a, b) => a.name.localeCompare(b.name));
    });
    setCurrent((picked.clips.find((c) => !labels(c).done) ?? first).name);
    setSelected(null);
  };
  /** Next to the open clips. The CSV names a clip by its file name, so a taken name stays out. */
  const add = (files: File[]) => {
    const taken = files.filter((f) => clips.some((c) => c.name === f.name));
    return pick(
      files.filter((f) => !taken.includes(f)),
      true,
      taken.map((f) => f.name),
    );
  };

  const clip = clips.find((c) => c.name === current);
  const alert = notice && (
    <p role="alert" className="border-b border-plate/40 bg-plate/10 px-6 py-2 text-plate">
      {t.notices[notice.kind](notice.names ?? "")}
    </p>
  );
  if (!clip) {
    return (
      <>
        {alert}
        <Welcome onPick={(files) => pick(files)} />
      </>
    );
  }

  const now = labels(clip);
  const change = (next: ClipLabels) =>
    update({ ...saved, clips: { ...saved.clips, [clip.id]: next } });
  const select = (index: number | null) => {
    setSelected(index);
    const rep = index === null ? undefined : now.reps[index];
    if (rep) player.current?.stopAt(rep.time);
  };
  /** Off the list only: its calls stay saved, so taking it off by mistake loses nothing. */
  const remove = () => {
    const index = clips.indexOf(clip);
    setCurrent((clips[index + 1] ?? clips[index - 1])?.name ?? "");
    setClips((list) => list.filter((c) => c.id !== clip.id));
    setSelected(null);
    setNotice((n) => (n?.kind === "notSaved" ? n : null));
  };
  const mark = (time: number) => {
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
          openspotter <span className="text-dust">{t.table}</span>
        </h1>
        <p className="text-dust tabular-nums">{t.finishedOf(finished, clips.length)}</p>
        <div className="ml-auto flex flex-wrap gap-2">
          <LanguageButton className="btn" />
          <ClipPicker folder={!TOUCH} className="btn" onPick={(files) => pick(files)}>
            {TOUCH ? t.changeVideos : t.changeFolder}
          </ClipPicker>
          <button type="button" className="btn-main" onClick={() => dialog.current?.showModal()}>
            {t.handIn}
          </button>
        </div>
      </header>
      <main className="flex flex-col gap-4 p-4 lg:grid lg:grid-cols-[15rem_minmax(0,1fr)_20rem] lg:gap-6 lg:p-6">
        <ClipList
          clips={clips}
          labels={labels}
          current={current}
          onAdd={add}
          onSelect={(name) => {
            setCurrent(name);
            setSelected(null);
          }}
        />
        <Player
          key={clip.id}
          source={clip.file}
          ref={player}
          marks={now.reps.map(({ time, faults }, i) => ({
            time,
            light: faults.length > 0 ? "fault" : "clean",
            label: t.verdict.repCall(i + 1, faults.length > 0, clock(time)),
          }))}
          selected={selected}
          onMark={mark}
          onSelect={select}
        />
        <Verdict
          clip={now}
          selected={selected}
          onSelect={select}
          onChange={change}
          onRemove={remove}
        />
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
