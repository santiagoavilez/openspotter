import type { Lift, MeasuredFault } from "../labels";
import { useCopy } from "../language";
import { Bones, GhostBones, Spot } from "../review/Bones";
import type { Point } from "../review/track";
import { DRAWINGS, PHONE_TURN } from "./poses";

const LINE = 1.1;
const HEAD = { away: 11, radius: 5.5 };

/** The plate around the bar: as big as the real one next to this body. */
function Plate({ at: [x, y] }: { at: Point }) {
  return <circle cx={x} cy={y} r={14} className="fill-dust/10 stroke-dust/50" strokeWidth={0.8} />;
}

/** In line with the torso, or resting on the bench. The pose model's line ends at the shoulder: this is only to read the drawing. */
function Head({ hip, shoulder }: { hip: Point; shoulder: Point }) {
  const length = Math.hypot(shoulder[0] - hip[0], shoulder[1] - hip[1]);
  const [x, y] = ([0, 1] as const).map(
    (axis) => shoulder[axis] + ((shoulder[axis] - hip[axis]) / length) * HEAD.away,
  );
  return (
    <circle cx={x} cy={y} r={HEAD.radius} strokeWidth={LINE} className="fill-none stroke-chalk" />
  );
}

/** A fault against a clean rep at the same moment. */
export function FaultDrawing({ lift, fault }: { lift: Lift; fault: MeasuredFault }) {
  const { clean, fault: bad, spot } = DRAWINGS[fault];
  const [bar] = bad;
  const joint = bad[spot];
  // The line has the arm first, except in the squat.
  const [shoulder, hip] = bad.slice(lift === "squat" ? 0 : 2);
  return (
    <svg viewBox="0 -4 100 106" aria-hidden="true" className="w-full">
      <path d="M4 100H96" strokeWidth={0.8} className="stroke-rail" />
      {lift === "bench" && (
        <path
          d="M20 60H76M26 60V100M70 60V100"
          strokeWidth={3}
          className="fill-none stroke-rail"
          strokeLinecap="round"
        />
      )}
      {bar && <Plate at={bar} />}
      {shoulder && hip && (
        <Head shoulder={shoulder} hip={lift === "bench" ? [hip[0], shoulder[1]] : hip} />
      )}
      <GhostBones line={clean} size={LINE} />
      <Bones line={bad} size={LINE} />
      {joint && <Spot at={joint} size={LINE} />}
    </svg>
  );
}

/** Where the phone goes around the bar, seen from above. */
export function PhoneDrawing({ lift }: { lift: Lift }) {
  const t = useCopy().landing;
  const turn = PHONE_TURN[lift];
  return (
    <svg
      viewBox={`10 10 130 ${lift === "bench" ? 86 : 40}`}
      role="img"
      aria-label={t.phone}
      className="w-full"
    >
      {lift === "bench" && (
        <rect x={44} y={18} width={12} height={46} rx={2} className="fill-rail" />
      )}
      <g className="fill-none stroke-dust" strokeLinecap="round">
        <path d="M14 30H86" strokeWidth={1.6} />
        <path d="M22 20V40M78 20V40" strokeWidth={4} />
      </g>
      <ellipse cx={50} cy={30} rx={11} ry={5} className="fill-chalk" />
      <circle cx={50} cy={lift === "bench" ? 22 : 30} r={4.5} className="fill-hall stroke-chalk" />
      <g transform={`rotate(${turn} 50 30)`}>
        <path d="M134 30 90 14V46Z" className="fill-plate/15" />
        <path d="M130 30H62" strokeWidth={1.2} strokeDasharray="3 3" className="stroke-plate" />
        <rect x={134} y={23} width={4} height={14} rx={1} className="fill-plate" />
      </g>
    </svg>
  );
}
