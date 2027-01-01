import { expect, type Page, type Route, test } from "@playwright/test";
import { CLIP } from "./clip";

// The project has no Node types.
interface Bytes {
  length: number;
  subarray(start: number, end: number): never;
}
declare const Buffer: { from(text: string, encoding: "base64"): Bytes };

const DEMO = "**/demo/deadlift.mp4";

/** Playwright's Chromium has no H.264, so the gray clip stands in for the demo's. In parts when asked for
 * them, as a real server does: WebKit on Ubuntu 26.04 cannot go back in a clip sent whole. */
function grayClip(route: Route) {
  const clip = Buffer.from(CLIP, "base64");
  const range = /bytes=(\d+)-(\d*)/.exec(route.request().headers().range ?? "");
  const start = Number(range?.[1] ?? 0);
  const last = clip.length - 1;
  const end = range?.[2] ? Math.min(Number(range[2]), last) : last;
  return route.fulfill({
    status: range ? 206 : 200,
    contentType: "video/webm",
    headers: {
      "accept-ranges": "bytes",
      ...(range && { "content-range": `bytes ${start}-${end}/${clip.length}` }),
    },
    body: clip.subarray(start, end + 1),
  });
}

/** The demo stays still at its fault, so the test is the only one moving it. */
async function openStill(page: Page) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Play" })).toBeEnabled();
}

const playsDemo = (page: Page) =>
  page
    .locator("video")
    .evaluate((el: HTMLVideoElement) => el.canPlayType('video/mp4; codecs="avc1.64001f"') !== "");

const place = (page: Page) =>
  page.locator("video").evaluate((el: HTMLVideoElement) => (el.paused ? el.currentTime : null));

test("the first screen of a phone says what it does and leads to the analysis", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeInViewport({ ratio: 1 });
  const analyze = page.getByRole("link", { name: "Analyze a video" }).first();
  await expect(analyze).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
  await analyze.click();
  await expect(page).toHaveURL(/\/review\/$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Review your lift");
});

test("the demo has its result ready and its clip, from the page's own host", async ({
  page,
  baseURL,
}) => {
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  const blocked: string[] = [];
  page.on("console", (message) => {
    if (message.text().includes("Content Security Policy")) blocked.push(message.text());
  });
  const clip = page.waitForRequest(DEMO);
  await page.emulateMedia({ reducedMotion: "reduce" }); // at the fault from the start
  await page.goto("/");
  await page.locator("video").scrollIntoViewIfNeeded();
  // Asked for apart: WebKit does not tell the headers of what a video loads.
  const file = await page.request.get((await clip).url());
  expect(file.headers()["content-type"]).toBe("video/mp4");

  const demo = page.getByRole("region", { name: "Example with a real deadlift" });
  await expect(demo.getByRole("heading", { name: "Hips first" })).toBeVisible();
  await expect(demo.locator("tbody")).toHaveCount(2);
  await expect(demo.locator("polyline")).not.toHaveCount(0);
  expect(requests.filter((url) => !url.startsWith(baseURL ?? ""))).toEqual([]);
  expect(requests.filter((url) => /\.(wasm|task|whl)$/.test(url))).toEqual([]);
  expect(blocked).toEqual([]);
});

test("the demo plays by itself, without sound, and stops at the fault with its correction", async ({
  page,
}) => {
  await page.goto("/");
  test.skip(!(await playsDemo(page)), "A browser without H.264");
  const video = page.locator("video");
  await video.scrollIntoViewIfNeeded();
  await expect.poll(() => place(page)).toBeNull();
  expect(await video.evaluate((el: HTMLVideoElement) => el.muted)).toBe(true);
  await expect(page.getByText("Chest and hips up together.", { exact: true })).toBeHidden();
  await expect.poll(() => place(page), { timeout: 20_000 }).toBeCloseTo(8.53, 1);
  await expect(page.getByText("Chest and hips up together.", { exact: true })).toBeVisible();
  await expect(page.locator("video ~ svg circle.stroke-red-light")).toBeVisible();
});

test("whoever pauses the demo keeps it where it is", async ({ page }) => {
  await page.route(DEMO, grayClip);
  await page.goto("/");
  await page.locator("video").scrollIntoViewIfNeeded();
  await page.getByRole("button", { name: "Pause" }).click();
  const at = await place(page);
  expect(at).toBeLessThan(4);
  await page.waitForTimeout(500);
  expect(await place(page)).toBe(at);
});

test("with less motion the demo is still, at the fault", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  test.skip(!(await playsDemo(page)), "A browser without H.264");
  await page.evaluate(() => {
    document.querySelector("video")?.addEventListener("play", () => (document.title = "played"));
  });
  await page.locator("video").scrollIntoViewIfNeeded();
  await expect.poll(() => place(page)).toBeCloseTo(8.53, 1);
  await expect(page.getByText("Chest and hips up together.", { exact: true })).toBeVisible();
  await expect(page).not.toHaveTitle("played");
});

test("tapping a rep or the curve of the demo takes the video there, and space still scrolls", async ({
  page,
}) => {
  await page.route(DEMO, grayClip);
  await openStill(page);
  await page.getByText("The numbers of each rep", { exact: true }).click();
  await page.locator("tbody").getByRole("button").first().click();
  await expect
    .poll(() => page.locator("video").evaluate((el: HTMLVideoElement) => el.currentTime))
    .toBeCloseTo(2.91, 1);
  const mark = page.locator("video ~ svg circle.stroke-red-light");
  await expect(mark).toHaveCount(0); // rep 1 had no fault
  // A tenth of the curve. The gray clip lasts 4 s, less than the demo's.
  const curve = page.getByRole("img", { name: /^Height through the clip/ });
  await curve.evaluate((el) => {
    el.scrollIntoView({ block: "end" });
  });
  const box = await curve.boundingBox();
  await curve.click({ position: { x: (box?.width ?? 0) * 0.1, y: 20 } });
  await expect
    .poll(() => page.locator("video").evaluate((el: HTMLVideoElement) => el.currentTime))
    .toBeCloseTo(1.42, 1);
  await page.locator("body").press("Space");
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  await expect(page.getByRole("button", { name: "Play" })).toBeVisible();
});

test("the curve takes the demo's own clip ahead and back", async ({ page }) => {
  await page.goto("/");
  test.skip(!(await playsDemo(page)), "A browser without H.264");
  await openStill(page);
  const video = page.locator("video");
  const curve = page.getByRole("img", { name: /^Height through the clip/ });
  await curve.evaluate((el) => {
    el.scrollIntoView({ block: "end" });
  });
  const width = (await curve.boundingBox())?.width ?? 0;
  for (const [part, second] of [
    [0.5, 7.1],
    [0.1, 1.42],
  ] as const) {
    await curve.click({ position: { x: width * part, y: 20 } });
    await expect
      .poll(() => video.evaluate((el: HTMLVideoElement) => (el.seeking ? null : el.currentTime)))
      .toBeCloseTo(second, 1);
  }
});

// A seek is over a moment before its event comes: WebKit lost what was asked for in between.
test("the video goes to the last place asked for, not to an older one", async ({ page }) => {
  await page.route(DEMO, grayClip);
  await openStill(page);
  const video = page.locator("video");
  await video.evaluate((el: HTMLVideoElement) => {
    const bar = document.querySelector<HTMLInputElement>("input[type=range]");
    const value = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
    const drag = (to: number, seeking: boolean) => {
      Object.defineProperty(el, "seeking", { value: seeking, configurable: true });
      value?.set?.call(bar, String(to));
      bar?.dispatchEvent(new Event("input", { bubbles: true }));
    };
    drag(1, false);
    drag(2, true);
    drag(3, false);
  });
  await page.waitForTimeout(500);
  expect(await video.evaluate((el: HTMLVideoElement) => el.currentTime)).toBeCloseTo(3, 1);
});

test("a demo that did not download can be tried again", async ({ page }) => {
  let down = true;
  await page.route(DEMO, (route) => (down ? route.abort() : grayClip(route)));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const again = page.getByRole("button", { name: "Try again" });
  await expect(again).toBeVisible();
  down = false;
  await again.click();
  await expect(page.getByRole("button", { name: "Play" })).toBeEnabled();
  await expect(again).toBeHidden();
});

test("the note and the prompt are copied, and shown when the browser refuses", async ({ page }) => {
  await page.addInitScript(() => {
    const copied: string[] = [];
    Object.assign(window, { copied });
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: (text: string) =>
          copied.length < 2 ? Promise.resolve(copied.push(text)) : Promise.reject(new Error("no")),
      },
    });
  });
  await page.goto("/");
  await page.getByText("Take the result to openGym or Claude").click();
  const openGym = page.getByRole("button", { name: "Copy the note for openGym" });
  await openGym.click();
  await expect(page.getByText("✓ Copied")).toHaveCount(1);
  await page.getByRole("button", { name: "Copy for Claude" }).click();
  await expect(page.getByText("✓ Copied")).toHaveCount(1); // the clipboard holds one thing
  await expect
    .poll(() => page.evaluate(() => Reflect.get(window, "copied") as string[]))
    .toHaveLength(2);
  const [note, prompt] = await page.evaluate(() => Reflect.get(window, "copied") as string[]);
  expect(note).toMatch(/^openspotter: hips rose first on 1 of 2 reps/);
  expect(prompt).toContain('"schema":"openspotter.result.v1"');

  await openGym.click();
  await expect(page.getByRole("textbox", { name: "Copy the note for openGym" })).toHaveValue(
    note ?? "",
  );
});

test("the judging table is one tap away", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "judge clips" }).click();
  await expect(page).toHaveURL(/\/judge\/$/);
  await expect(page).toHaveTitle("openspotter: judging table");
});
