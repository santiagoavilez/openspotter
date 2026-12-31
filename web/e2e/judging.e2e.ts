import { type Download, expect, type Page, test } from "@playwright/test";
import { CLIP } from "./clip";

/** File name to content: a clip that plays (the number makes same-size copies differ) or a broken one. */
type Folder = Record<string, number | "broken">;

/** Hands the files to the page's own picker. Built in the page: the test needs no files on disk. */
async function pick(page: Page, folder: Folder, input = page.locator("input[type=file]").first()) {
  await input.evaluate(
    (input: HTMLInputElement, { folder, clip }) => {
      const picked = new DataTransfer();
      for (const [name, content] of Object.entries(folder)) {
        const parts =
          content === "broken"
            ? ["not a video"]
            : // An EBML "void" element at the end: players skip it.
              [
                Uint8Array.from(atob(clip), (c) => c.charCodeAt(0)),
                new Uint8Array([0xec, 0x81, content]),
              ];
        picked.items.add(new File(parts, name, { type: "video/webm" }));
      }
      input.files = picked.files;
      input.dispatchEvent(new Event("change", { bubbles: true }));
    },
    { folder, clip: CLIP },
  );
}

const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name });
const reps = (page: Page) => page.getByRole("list", { name: "Reps" }).getByRole("button");
const inList = (page: Page, clip: string) =>
  page.getByRole("navigation", { name: "Clips" }).getByRole("button", { name: clip });
const canMark = (page: Page) => expect(button(page, "Mark a rep")).toBeEnabled();

async function open(page: Page, folder: Folder) {
  await page.goto("/judge/");
  await pick(page, folder);
}

test("M marks a rep once, however many times it is pressed at that moment", async ({ page }) => {
  await open(page, { "squat-1.webm": 1 });
  await canMark(page);
  await page.keyboard.press("m");
  await page.keyboard.press("m");
  await expect(reps(page)).toHaveCount(1);

  await page.getByRole("slider", { name: "Position in the clip" }).fill("2");
  await page.keyboard.press("m");
  await expect(reps(page)).toHaveCount(2);
});

test("M does nothing on a clip that cannot play", async ({ page }) => {
  await open(page, { "squat-1.webm": "broken" });
  await expect(page.getByRole("alert")).toContainText("cannot play this clip");
  await page.keyboard.press("m");
  await expect(button(page, "Mark a rep")).toBeDisabled();
  await expect(inList(page, "squat-1.webm")).toContainText("to do");
});

test("space plays after clicking a fault, and the fault stays", async ({ page }) => {
  await open(page, { "squat-1.webm": 1 });
  await canMark(page);
  await page.keyboard.press("m");
  await button(page, "Shallow").click();
  await page.keyboard.press("Space");
  await expect(button(page, "Pause")).toBeVisible();
  await expect(button(page, "Shallow")).toHaveAttribute("aria-pressed", "true");
});

test("holding a digit toggles its fault once", async ({ page }) => {
  await open(page, { "squat-1.webm": 1 });
  await canMark(page);
  await page.keyboard.press("m");
  await page.keyboard.down("1");
  await page.keyboard.down("1"); // the browser reports this one as a repeat
  await page.keyboard.up("1");
  await expect(button(page, "Shallow")).toHaveAttribute("aria-pressed", "true");
});

test("a reload keeps the calls", async ({ page }) => {
  await open(page, { "squat-1.webm": 1 });
  await canMark(page);
  await page.keyboard.press("m");
  await page.keyboard.press("1");
  await button(page, "Finish this clip").click();

  await page.reload();
  await pick(page, { "squat-1.webm": 1 });
  await expect(inList(page, "squat-1.webm")).toContainText("finished");
  await expect(reps(page)).toHaveAccessibleName("Rep 1, with faults");
});

test("two tabs do not erase each other's calls", async ({ page, context }) => {
  const other = await context.newPage();
  const folder = { "squat-1.webm": 1, "squat-2.webm": 2 };
  await open(page, folder);
  await open(other, folder);

  await canMark(page);
  await page.keyboard.press("m");
  await expect(inList(other, "squat-1.webm")).toContainText("1 marked");

  await inList(other, "squat-2.webm").click();
  await canMark(other);
  await other.keyboard.press("m");
  await expect(inList(page, "squat-2.webm")).toContainText("1 marked");

  await page.reload();
  await pick(page, folder);
  await expect(inList(page, "squat-1.webm")).toContainText("1 marked");
  await expect(inList(page, "squat-2.webm")).toContainText("1 marked");
});

test("a good copy with the same name replaces a broken clip", async ({ page }) => {
  await open(page, { "squat-1.webm": "broken" });
  await expect(page.getByRole("alert")).toContainText("cannot play this clip");
  await pick(page, { "squat-1.webm": 1 });
  await canMark(page);
  await expect(page.getByRole("alert")).toBeHidden();
});

test("another video with the same name and size starts empty", async ({ page }) => {
  await open(page, { "squat-1.webm": 1 });
  await canMark(page);
  await page.keyboard.press("m");
  await expect(inList(page, "squat-1.webm")).toContainText("1 marked");

  await pick(page, { "squat-1.webm": 2 });
  await expect(inList(page, "squat-1.webm")).toContainText("to do");
  await pick(page, { "squat-1.webm": 1 });
  await expect(inList(page, "squat-1.webm")).toContainText("1 marked");
});

test("the files hold only the finished clips of the open folder", async ({ page, context }) => {
  await open(page, { "squat-old.webm": 1 });
  await canMark(page);
  await page.keyboard.press("m");
  await button(page, "Finish this clip").click();

  await pick(page, { "squat-done.webm": 2, "squat-open.webm": 3 });
  for (const clip of ["squat-open.webm", "squat-done.webm"]) {
    await inList(page, clip).click();
    await canMark(page);
    await page.keyboard.press("m");
    await expect(inList(page, clip)).toContainText("1 marked");
  }
  await page.keyboard.press("1");
  await button(page, "Finish this clip").click();
  await button(page, "Hand in").click();
  await page.getByLabel("Your code").fill("coach-a");

  const reader = await context.newPage();
  await reader.setContent("<input type=file>");
  const text = async (download: Download) => {
    const input = reader.locator("input");
    await input.setInputFiles(await download.path());
    return input.evaluate((el: HTMLInputElement) => el.files?.[0]?.text());
  };
  const save = async (name: string) => {
    const download = page.waitForEvent("download");
    await button(page, name).click();
    return download;
  };

  const labels = await save("1. Labels");
  expect(labels.suggestedFilename()).toBe("labels-coach-a.csv");
  expect(await text(labels)).toBe(
    "clip_id,rep,coach_id,depth_ok,faults,notes,time_s\n" +
      "squat-done.webm,1,coach-a,false,shallow_depth,,0.00\n",
  );
  const counts = await save("2. Rep counts");
  expect(counts.suggestedFilename()).toBe("rep_counts-coach-a.csv");
  expect(await text(counts)).toBe("clip,lift,true_reps\nsquat-done.webm,squat,1\n");
});

test("the browser blocks the page from sending anything", async ({ page }) => {
  await page.goto("/judge/");
  // The page's own address answers, so only the policy can stop this.
  const result = await page.evaluate(
    () =>
      new Promise<string>((resolve) => {
        document.addEventListener("securitypolicyviolation", (e) => resolve(e.effectiveDirective));
        fetch(location.href).then(
          () => resolve("sent"),
          () => undefined,
        );
      }),
  );
  expect(result).toBe("connect-src");
});

test.describe("in a Spanish browser", () => {
  test.use({ locale: "es-AR" });

  test("the page is in Spanish, and switching language keeps the calls", async ({ page }) => {
    await open(page, { "squat-1.webm": 1 });
    await expect(page.locator("html")).toHaveAttribute("lang", "es");
    await expect(page).toHaveTitle("openspotter: mesa de jueces");
    await expect(button(page, "Marcar rep")).toBeEnabled();
    await page.keyboard.press("m");
    await button(page, "Poca profundidad").click();

    await button(page, "English").click();
    await expect(button(page, "Shallow")).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");

    await page.reload();
    await expect(page.getByRole("heading", { name: "You are the referee" })).toBeVisible();
    await pick(page, { "squat-1.webm": 1 });
    await expect(reps(page)).toHaveAccessibleName("Rep 1, with faults");
  });
});

const slider = (page: Page) => page.getByRole("slider", { name: "Position in the clip" });
const at = (page: Page) => slider(page).inputValue().then(Number);

test("the bar drags from a mark just made, and the mark stays", async ({ page }) => {
  await open(page, { "squat-1.webm": 1 });
  await canMark(page);
  await slider(page).fill("1");
  await page.keyboard.press("m");

  await slider(page).scrollIntoViewIfNeeded();
  const bar = await slider(page).boundingBox();
  if (!bar) throw new Error("no bar");
  const y = bar.y + bar.height / 2;
  await page.mouse.move(bar.x + bar.width / 4, y);
  await page.mouse.down();
  await page.mouse.move(bar.x + bar.width * 0.75, y, { steps: 20 });
  await page.mouse.up();
  await expect.poll(() => at(page)).toBeGreaterThan(2.8);
  await expect
    .poll(() => page.locator("video").evaluate((v: HTMLVideoElement) => v.currentTime))
    .toBeCloseTo(await at(page), 1);
  await expect(reps(page)).toHaveCount(1);
});

test("a clip that fails halfway goes on from there, and stops after a few tries", async ({
  page,
}) => {
  const video = page.locator("video");
  // Reloading takes a moment, and only then can it fail again.
  const fail = async () => {
    const reloaded = video.evaluate(
      (v: HTMLVideoElement) =>
        new Promise((done) => {
          v.addEventListener("seeked", done, { once: true });
          v.dispatchEvent(new Event("error"));
          setTimeout(done, 1500);
        }),
    );
    await reloaded;
  };
  await open(page, { "squat-1.webm": 1 });
  await canMark(page);
  await button(page, "0.25×").click();
  await slider(page).fill("2");
  await button(page, "Play").click();
  await fail();
  await expect(button(page, "Pause")).toBeVisible();
  expect(await at(page)).toBeGreaterThanOrEqual(1.9);
  expect(await video.evaluate((v: HTMLVideoElement) => v.playbackRate)).toBe(0.25);
  await expect(page.getByRole("alert")).toBeHidden();

  await button(page, "Pause").click();
  for (let i = 0; i < 3; i++) await fail();
  await expect(page.getByRole("alert")).toContainText("stopped playing");
  await button(page, "Try again").click();
  await canMark(page);
  await expect.poll(() => at(page)).toBeGreaterThanOrEqual(1.9);
});

test("warns when the phone's gallery changed the name of a clip", async ({ page }) => {
  await open(page, { "1000326545.webm": 1 });
  await expect(page.getByRole("alert")).toContainText("Choose them from the Files app");
  await pick(page, { "squat-1.webm": 1 });
  await expect(page.getByRole("alert")).toBeHidden();
});

test("a mark takes the time on the clock, even before the video gets there", async ({ page }) => {
  await open(page, { "squat-1.webm": 1 });
  await canMark(page);
  const video = page.locator("video");
  // A slow phone: the first seek is still under way when the second is asked for.
  await video.evaluate((v) =>
    Object.defineProperty(v, "seeking", { value: true, configurable: true }),
  );
  await slider(page).fill("3");
  await page.keyboard.press("m");
  await expect(button(page, "Rep 1 at 0:03.00")).toBeVisible();
  await video.evaluate((v) => {
    Reflect.deleteProperty(v, "seeking");
    v.dispatchEvent(new Event("seeked"));
  });

  await slider(page).fill("1");
  await expect
    .poll(() => video.evaluate((v: HTMLVideoElement) => !v.seeking && v.currentTime))
    .toBeCloseTo(1, 1);
  await video.evaluate((v) => {
    v.dispatchEvent(new Event("error"));
    document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "m", bubbles: true }));
  });
  await expect(button(page, "Rep 1 at 0:01.00")).toBeVisible();
  await expect(reps(page)).toHaveCount(2);
});

test("adding a video keeps the finished ones, and both are handed in", async ({ page }) => {
  const add = page.getByLabel("+ Add video");
  await open(page, { "squat-1.webm": 1 });
  await canMark(page);
  await page.keyboard.press("m");
  await button(page, "Finish this clip").click();

  await pick(page, { "bench-2.webm": 2 }, add);
  await expect(inList(page, "bench-2.webm")).toHaveAttribute("aria-current", "true");
  await expect(inList(page, "squat-1.webm")).toContainText("finished");
  await canMark(page);
  await page.keyboard.press("m");
  await button(page, "Finish this clip").click();
  await expect(page.getByText("2 of 2 clips finished")).toBeVisible();

  // Another video with a name already in the list could not be told apart in the CSV.
  await pick(page, { "squat-1.webm": 3 }, add);
  await expect(page.getByRole("alert")).toContainText("Not added");
  await expect(page.getByRole("alert")).toContainText("squat-1.webm");
  await expect(inList(page, "squat-1.webm")).toContainText("finished");
  await button(page, "Hand in").click();
  await expect(page.getByRole("dialog")).toContainText("2 clips finished.");
});

test("two videos added at once both stay, even if the first is slow to read", async ({ page }) => {
  const add = page.getByLabel("+ Add video");
  await open(page, { "squat-1.webm": 1 });
  await canMark(page);
  await page.evaluate(() => {
    // eslint-disable-next-line @typescript-eslint/unbound-method
    const read = Blob.prototype.arrayBuffer;
    let wait = 600;
    Blob.prototype.arrayBuffer = async function () {
      const ms = wait;
      wait = 0; // only the first read is slow
      await new Promise((done) => setTimeout(done, ms));
      return read.call(this);
    };
  });
  await pick(page, { "bench-2.webm": 2 }, add);
  await pick(page, { "deadlift-3.webm": 3 }, add);
  await expect(inList(page, "deadlift-3.webm")).toBeVisible();
  await expect(inList(page, "bench-2.webm")).toBeVisible();
  await expect(page.getByText("0 of 3 clips finished")).toBeVisible();
});

test("a video chosen by mistake can be taken off, unless it is finished", async ({ page }) => {
  const takeOff = button(page, "Take this video off the list");
  await open(page, { "bench-1.webm": 1, "squat-2.webm": 2 });
  await canMark(page);
  await page.keyboard.press("m");
  await takeOff.click();
  await expect(inList(page, "bench-1.webm")).toBeHidden();
  await expect(inList(page, "squat-2.webm")).toHaveAttribute("aria-current", "true");

  await canMark(page);
  await page.keyboard.press("m");
  await button(page, "Finish this clip").click();
  await expect(takeOff).toBeHidden();
  await expect(page.getByText("1 of 1 clips finished")).toBeVisible();

  // Its calls come back with it, and taking off the last one goes back to the start.
  await pick(page, { "bench-1.webm": 1 }, page.getByLabel("+ Add video"));
  await expect(inList(page, "bench-1.webm")).toContainText("1 marked");
  await inList(page, "squat-2.webm").click();
  await button(page, "Reopen this clip").click();
  await takeOff.click();
  await takeOff.click();
  await expect(page.getByRole("heading", { name: "You are the referee" })).toBeVisible();
});

test("tapping a rep wins over a drag the video has not caught up with", async ({ page }) => {
  await open(page, { "squat-1.webm": 1 });
  await canMark(page);
  await slider(page).fill("1");
  await page.keyboard.press("m");
  const video = page.locator("video");
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.seeking)).toBe(false);
  await video.evaluate((v) =>
    Object.defineProperty(v, "seeking", { value: true, configurable: true }),
  );
  await slider(page).fill("3");
  await reps(page).first().click();
  await video.evaluate((v) => {
    Reflect.deleteProperty(v, "seeking");
    v.dispatchEvent(new Event("seeked"));
  });
  await expect.poll(() => at(page)).toBeCloseTo(1, 1);
  await expect
    .poll(() => video.evaluate((v: HTMLVideoElement) => !v.seeking && v.currentTime))
    .toBeCloseTo(1, 1);
});
