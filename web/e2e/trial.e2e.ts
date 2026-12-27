import { expect, test } from "@playwright/test";
import { CLIP } from "./clip";

// The gray clip has nobody in it. The core's own message for that proves that the whole chain ran
// under the page's policy: video reader, pose model and Python.
test("a clip is analyzed in the browser, without other hosts", async ({
  page,
  baseURL,
  browserName,
}) => {
  test.setTimeout(120_000);
  const elsewhere: string[] = [];
  page.on("request", (request) => {
    if (!/^(blob|data):/.test(request.url()) && !request.url().startsWith(baseURL ?? ""))
      elsewhere.push(request.url());
  });
  const blocked: string[] = [];
  page.on("console", (message) => {
    if (message.text().includes("Content Security Policy")) blocked.push(message.text());
  });

  await page.goto("/trial/");
  const webgl = await page.evaluate(() => !!new OffscreenCanvas(1, 1).getContext("webgl2"));
  // MediaPipe needs WebGL even on the CPU, and Firefox has none on CI's Linux.
  test.skip(browserName === "firefox" && !webgl, "Firefox without WebGL");
  await page.locator("input[type=file]").evaluate((input: HTMLInputElement, clip) => {
    const picked = new DataTransfer();
    picked.items.add(new File([Uint8Array.from(atob(clip), (c) => c.charCodeAt(0))], "a.webm"));
    input.files = picked.files;
  }, CLIP);
  await page.getByLabel("Processor").selectOption("CPU");
  await page.getByRole("button", { name: "Analyze" }).click();

  await expect(page.getByRole("status")).toContainText("no person detected", { timeout: 100_000 });
  expect(elsewhere).toEqual([]);
  // MediaPipe tries to report usage metrics to Google. Anything else blocked is a bug of ours.
  expect(blocked.filter((text) => !text.includes("https://odml.pa.googleapis.com/"))).toEqual([]);
});
