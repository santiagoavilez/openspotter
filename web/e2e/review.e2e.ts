import { expect, type Page, test } from "@playwright/test";
import { CLIP } from "./clip";

/** Hands the page a file, as its picker would. */
const choose = (page: Page, base64: string) =>
  page.locator("input[type=file]").evaluate((input: HTMLInputElement, base64) => {
    const picked = new DataTransfer();
    picked.items.add(new File([Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))], "a.webm"));
    input.files = picked.files;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }, base64);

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

  await page.goto("/review/");
  const webgl = await page.evaluate(() => !!new OffscreenCanvas(1, 1).getContext("webgl2"));
  // MediaPipe needs WebGL even on the CPU, and Firefox has none on CI's Linux.
  test.skip(browserName === "firefox" && !webgl, "Firefox without WebGL");
  await page.getByRole("button", { name: "squat" }).click();
  await choose(page, CLIP);

  // The first try uses the GPU, which a test machine may not have. The second must work anyway.
  const again = page.getByRole("button", { name: "Try another way" });
  await again.click({ timeout: 80_000 });
  await expect(page.getByRole("alert")).toContainText("Nobody could be seen", { timeout: 80_000 });
  await expect(again).toBeHidden(); // there is no third way
  expect(elsewhere).toEqual([]);
  // MediaPipe tries to report usage metrics to Google. Anything else blocked is a bug of ours.
  expect(blocked.filter((text) => !text.includes("https://odml.pa.googleapis.com/"))).toEqual([]);
});

test("a file that is not a video says so, and another one can be chosen", async ({ page }) => {
  await page.goto("/review/");
  await expect(page.getByText("Choose the video")).toBeHidden(); // the lift goes first
  await page.getByRole("button", { name: "bench" }).click();
  await choose(page, btoa("not a video"));
  await expect(page.getByRole("alert")).toContainText("cannot read this video");
  await expect(page.getByRole("button", { name: "bench" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Try another way" })).toBeHidden();
  await expect(page.getByText("Choose the video")).toBeVisible();
});
