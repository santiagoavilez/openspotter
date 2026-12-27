type Point = [x: number, y: number, visibility: number];

/** Side-view squat in the 64x48 picture of `CLIP`, whose 40 frames run at 10 a second: a deep rep with its
 * bottom at 1 s and a shallow one, a little to the right, with its bottom at 2.8 s. */
export const SQUAT: Point[][] = Array.from({ length: 40 }, (_, frame) => {
  const time = frame / 10;
  const second = time > 1.9;
  const fromBottom = Math.abs(time - (second ? 2.8 : 1));
  const down =
    fromBottom < 0.8 ? ((1 + Math.cos((fromBottom / 0.8) * Math.PI)) / 2) * (second ? 0.6 : 1) : 0;
  const x = second ? 4 : 0;
  const hip: Point = [x + 32 - 6 * down, 24 + 12 * down, 0.95];
  const points = Array.from({ length: 33 }, (): Point => [0, 0, 0.3]);
  // MediaPipe's numbers for each joint, left and right.
  const joints: [number[], Point][] = [
    [
      [11, 12],
      [hip[0] + 4 * down, hip[1] - 13, 0.95],
    ],
    [[23, 24], hip],
    [
      [25, 26],
      [x + 32, 34, 0.95],
    ],
    [
      [27, 28],
      [x + 30, 44, 0.95],
    ],
  ];
  for (const [sides, point] of joints) for (const side of sides) points[side] = point;
  return points;
});
