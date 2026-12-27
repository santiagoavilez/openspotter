type Point = [x: number, y: number, visibility: number];

/** Side-view squat in the 64x48 picture of `CLIP`, whose 40 frames run at 10 a second: standing, one
 * rep from 1 to 3 s with its bottom at 2 s, and standing again. */
export const SQUAT: Point[][] = Array.from({ length: 40 }, (_, frame) => {
  const time = frame / 10;
  const down = time > 1 && time < 3 ? (1 - Math.cos((time - 1) * Math.PI)) / 2 : 0;
  const hip: Point = [32 - 6 * down, 24 + 12 * down, 0.95];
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
      [32, 34, 0.95],
    ],
    [
      [27, 28],
      [30, 44, 0.95],
    ],
  ];
  for (const [sides, point] of joints) for (const side of sides) points[side] = point;
  return points;
});
