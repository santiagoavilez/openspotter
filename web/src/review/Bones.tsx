import type { Point } from "./track";

/** The lifter's line. `size` is its width, in units of the picture it is drawn on. */
export function Bones({ line, size }: { line: Point[]; size: number }) {
  return (
    <>
      {/* The dark edge keeps the line visible over light clothes and walls. */}
      <polyline
        points={line.join(" ")}
        strokeWidth={size * 2}
        strokeLinejoin="round"
        className="fill-none stroke-hall/60"
      />
      <polyline
        points={line.join(" ")}
        strokeWidth={size}
        strokeLinejoin="round"
        className="fill-none stroke-chalk"
      />
      {line.map(([x, y], i) => (
        <circle
          key={i}
          cx={x}
          cy={y}
          r={size * 1.4}
          strokeWidth={size * 0.7}
          className="fill-hall stroke-chalk"
        />
      ))}
    </>
  );
}

/** The clean rep, to compare with. */
export function GhostBones({ line, size }: { line: Point[]; size: number }) {
  return (
    <polyline
      points={line.join(" ")}
      strokeWidth={size}
      strokeDasharray={size * 2.5}
      strokeLinejoin="round"
      className="fill-none stroke-plate"
    />
  );
}

/** The joint of the fault. */
export function Spot({ at: [x, y], size }: { at: Point; size: number }) {
  return (
    <circle
      cx={x}
      cy={y}
      r={size * 6}
      strokeWidth={size * 1.5}
      className="fill-none stroke-red-light"
    />
  );
}
