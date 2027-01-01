import { expect, type Page, test } from "@playwright/test";
import { CLIP } from "./clip";
import { SQUAT } from "./squat";

/** Hands the page a file, as its picker would. */
const choose = (page: Page, base64: string) =>
  page.locator("input[type=file]").evaluate((input: HTMLInputElement, base64) => {
    const picked = new DataTransfer();
    picked.items.add(new File([Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))], "a.webm"));
    input.files = picked.files;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }, base64);

const analyze = (page: Page) => page.getByRole("button", { name: "Analyze" }).click();

// The gray clip has nobody in it. The core's own message for that proves that the whole chain ran
// under the page's policy: video reader, pose model and Python.
test("a clip is analyzed in the browser, without other hosts", async ({
  page,
  baseURL,
  browserName,
}) => {
  test.setTimeout(180_000);
  const elsewhere: string[] = [];
  page.on("request", (request) => {
    if (!/^(blob|data):/.test(request.url()) && !request.url().startsWith(baseURL ?? ""))
      elsewhere.push(request.url());
  });
  const blocked: string[] = [];
  page.on("console", (message) => {
    if (message.text().includes("Content Security Policy")) blocked.push(message.text());
  });

  // How many frames each try hands to Python.
  const tries: number[] = [];
  await page.exposeFunction("onFrames", (count: number) => tries.push(count));
  await page.addInitScript(() => {
    const stringify = JSON.stringify;
    JSON.stringify = (value: unknown) => {
      if (typeof value === "object" && value && "frames" in value && Array.isArray(value.frames))
        (window as unknown as { onFrames: (count: number) => void }).onFrames(value.frames.length);
      return stringify(value);
    };
  });

  await page.goto("/review/");
  const webgl = await page.evaluate(() => !!new OffscreenCanvas(1, 1).getContext("webgl2"));
  // MediaPipe needs WebGL even on the CPU, and Firefox has none on CI's Linux.
  test.skip(browserName === "firefox" && !webgl, "Firefox without WebGL");
  await page.getByRole("button", { name: "squat" }).click();
  await choose(page, CLIP);
  await page.getByRole("slider", { name: "Start of the part" }).fill("1");
  await page.getByRole("slider", { name: "End of the part" }).fill("3");
  await expect(page.getByText("2 of 4 s")).toBeVisible();
  await analyze(page);

  // The first try uses the GPU, which a test machine may not have. The second must work anyway.
  const again = page.getByRole("button", { name: "Try another way" });
  await again.click({ timeout: 80_000 });
  await expect(page.getByRole("alert")).toContainText("Nobody could be seen", { timeout: 80_000 });
  await expect(again).toBeHidden(); // there is no third way
  expect(tries.at(-1)).toBe(20); // the second try keeps the cut: 2 s at 10 frames a second
  expect(elsewhere).toEqual([]);
  // MediaPipe tries to report usage metrics to Google. Anything else blocked is a bug of ours.
  expect(blocked.filter((text) => !text.includes("https://odml.pa.googleapis.com/"))).toEqual([]);
});

// Videos with people are never committed: the gray clip plays, and a drawn squat takes the place of what
// the pose model saw in it on the way to Python.
for (const follows of [true, false])
  test(`tapping a rep shows its bottom with the clean rep over it, ${follows ? "with" : "without"} frame callbacks`, async ({
    page,
    browserName,
  }) => {
    test.setTimeout(180_000);
    await page.addInitScript(
      ({ squat, follows }) => {
        const stringify = JSON.stringify;
        JSON.stringify = (value: unknown) =>
          stringify(
            typeof value === "object" && value && "frames" in value
              ? { ...value, frames: squat }
              : value,
          );
        // Firefox before 132 has no such method.
        if (!follows)
          Reflect.deleteProperty(HTMLVideoElement.prototype, "requestVideoFrameCallback");
      },
      { squat: SQUAT, follows },
    );
    await page.goto("/review/");
    const webgl = await page.evaluate(() => !!new OffscreenCanvas(1, 1).getContext("webgl2"));
    test.skip(browserName === "firefox" && !webgl, "Firefox without WebGL");
    await page.getByRole("button", { name: "squat" }).click();
    await choose(page, CLIP);
    await analyze(page);

    const rep = page.locator("tbody").getByRole("button").nth(1);
    const again = page.getByRole("button", { name: "Try another way" });
    await expect(rep.or(again)).toBeVisible({ timeout: 80_000 });
    if (await again.isVisible()) await again.click(); // a test machine may have no GPU
    await expect(rep).toBeVisible({ timeout: 80_000 });
    await page.getByRole("button", { name: "Play" }).click();
    const video = page.locator("video");
    await expect.poll(() => video.evaluate((el: HTMLVideoElement) => el.currentTime)).not.toBe(0);
    await rep.click();

    await expect
      .poll(() =>
        video.evaluate((el: HTMLVideoElement) => ({
          stopped: el.paused && !el.seeking,
          frame: Math.floor(el.currentTime * 10),
        })),
      )
      .toEqual({ stopped: true, frame: 28 });
    const skeleton = page.getByRole("region", { name: "Video" }).locator("polyline");
    // From shoulder to ankle, each with the hip at its lowest: the clean rep where the shallow one stands.
    const [ghost, lifter] = [skeleton.first(), skeleton.last()];
    await expect(lifter).toHaveAttribute("points", /^34.8,17.9 32.5,30.9 36,34 34,44$/);
    await expect(ghost).toHaveAttribute("points", /^34.09\d*,22.5 30.2\d*,35.5 36,34 34,44$/);
    await expect(page.locator("circle.stroke-red-light")).toHaveAttribute("cx", "32.5"); // the hip
    await page.getByRole("button", { name: "Ghost: rep 1" }).click();
    await expect(skeleton).toHaveCount(2); // the line and its dark edge
  });

test("a file that is not a video says so, and another one can be chosen", async ({ page }) => {
  await page.goto("/review/");
  await expect(page.getByText("Choose the video")).toBeHidden(); // the lift goes first
  await page.getByRole("button", { name: "bench" }).click();
  await choose(page, btoa("not a video"));
  await analyze(page);
  await expect(page.getByRole("alert")).toContainText("cannot read this video");
  await expect(page.getByRole("button", { name: "bench" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Try another way" })).toBeHidden();
  await expect(page.getByText("Choose the video")).toBeVisible();
});
