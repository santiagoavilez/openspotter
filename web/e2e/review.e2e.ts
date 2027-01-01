import { expect, type Page, test } from "@playwright/test";
import { CLIP } from "./clip";
import { SQUAT } from "./squat";

/** As long as the ones some phones give, with no space where to break the line. */
const NAME = "1000326545_a_long_name_without_any_space_to_break_the_line_2026.webm";

/** Hands the page a file, as its picker would. */
const choose = (page: Page, base64: string) =>
  page.locator("input[type=file]").evaluate(
    (input: HTMLInputElement, { base64, name }) => {
      const picked = new DataTransfer();
      picked.items.add(new File([Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))], name));
      input.files = picked.files;
      input.dispatchEvent(new Event("change", { bubbles: true }));
    },
    { base64, name: NAME },
  );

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

/** Videos with people are never committed: the gray clip plays, and a drawn squat takes the place of what
 * the pose model saw in it on the way to Python. Ends with the result on screen. */
async function analyzeSquat(page: Page, browserName: string) {
  await page.addInitScript((squat) => {
    const stringify = JSON.stringify;
    JSON.stringify = (value: unknown) =>
      stringify(
        typeof value === "object" && value && "frames" in value
          ? { ...value, frames: squat }
          : value,
      );
  }, SQUAT);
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
  return rep;
}

for (const follows of [true, false])
  test(`tapping a rep shows its bottom with the clean rep over it, ${follows ? "with" : "without"} frame callbacks`, async ({
    page,
    browserName,
  }) => {
    test.setTimeout(180_000);
    // Firefox before 132 has no such method.
    if (!follows)
      await page.addInitScript(() => {
        Reflect.deleteProperty(HTMLVideoElement.prototype, "requestVideoFrameCallback");
      });
    const rep = await analyzeSquat(page, browserName);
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

test("an analysis is still there after closing the page, and its clip can be chosen again", async ({
  page,
  browserName,
}) => {
  test.setTimeout(180_000);
  const rep = await analyzeSquat(page, browserName);
  await expect(page.getByText("Saved in this browser")).toBeVisible();

  await page.reload();
  const saved = page.getByRole("listitem").filter({ hasText: NAME });
  await expect(saved).toHaveCount(1); // a second try takes the place of the first
  await expect(saved).toContainText("2 reps. Shallow");
  const overflow = () =>
    page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(await overflow()).toBeLessThanOrEqual(0);
  await saved.getByRole("button").first().click();
  await expect(rep).toBeVisible();
  expect(await overflow()).toBeLessThanOrEqual(0);
  const video = page.locator("video");
  await expect(video).toHaveCount(0);

  await choose(page, btoa("not a video"));
  await expect(page.getByRole("alert")).toContainText("not the video of this analysis");
  await choose(page, CLIP);
  await expect(page.getByRole("alert")).toBeHidden();
  await rep.click();
  await expect
    .poll(() => video.evaluate((el: HTMLVideoElement) => Math.floor(el.currentTime * 10)))
    .toBe(28);
  await expect(
    page.getByRole("region", { name: "Video" }).locator("polyline").last(),
  ).toHaveAttribute("points", /^34.8,17.9/);

  await page.getByRole("button", { name: "Review another video" }).click();
  page.once("dialog", (dialog) => void dialog.dismiss());
  await saved.getByRole("button", { name: "Delete" }).click();
  await expect(saved).toHaveCount(1);
  page.once("dialog", (dialog) => void dialog.accept());
  await saved.getByRole("button", { name: "Delete" }).click();
  await expect(saved).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Review your lift" })).toBeVisible();
  await expect(page.getByText("Your analyses")).toBeHidden();
});

test("a browser that refuses storage shows the result and says it is not kept", async ({
  page,
  browserName,
}) => {
  test.setTimeout(180_000);
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () => {
      throw new DOMException("blocked", "SecurityError");
    };
  });
  await analyzeSquat(page, browserName);
  await expect(page.getByRole("alert")).toContainText("did not let the page save");
  await page.getByRole("button", { name: "Review another video" }).click();
  await expect(page.getByText("does not let the page save analyses")).toBeVisible();
});

test("Analyze stays in place when the clip loads, so a tap on it is not lost", async ({ page }) => {
  await page.addInitScript(() => {
    const top = () =>
      [...document.querySelectorAll("button")]
        .find((button) => button.textContent === "Analyze")
        ?.getBoundingClientRect().top;
    // On its way down to the video: before the page knows how long the clip is.
    document.addEventListener(
      "loadedmetadata",
      () => {
        document.documentElement.dataset.before = String(top());
        setTimeout(() => (document.documentElement.dataset.after = String(top())), 200);
      },
      true,
    );
  });
  await page.goto("/review/");
  await page.getByRole("button", { name: "squat" }).click();
  await choose(page, CLIP);
  const html = page.locator("html");
  await expect(html).toHaveAttribute("data-after", /\d/);
  expect(await html.getAttribute("data-after")).toBe(await html.getAttribute("data-before"));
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
