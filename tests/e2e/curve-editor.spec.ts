import { expect, test } from "@playwright/test";
import { baseline, button, curveApi, custom, editor, loadPeak, manager, peak, point, profileId, setId, source } from "./curve-fixtures";
import type { Page } from "@playwright/test";

// Answers the one native confirm that `action` opens. The listener is armed before the action and the answer is awaited with it,
// so a confirm that arrives late can never be handled by a leftover one-shot listener from an earlier step.
async function answerConfirm(page: Page, answer: "accept" | "dismiss", action: () => Promise<unknown>) {
  const handled = page.waitForEvent("dialog").then(async (dialog) => { expect(dialog.type()).toBe("confirm"); await dialog[answer](); });
  await Promise.all([handled, action()]);
}

test("numeric cells keep typing drafts and commit precise, bounded values", async ({ page }, testInfo) => {
  if (testInfo.project.name === "mobile-web") await page.setViewportSize({ width: 360, height: 800 });
  const state = await curveApi(page);
  await page.goto("/builder"); await custom(page); await button(page, "Add point").click();
  const energy = page.getByRole("spinbutton", { name: "Point 2 energy", exact: true });
  const position = page.getByRole("spinbutton", { name: "Point 2 position %", exact: true });
  await expect(energy).toHaveValue("6"); await expect(position).toHaveValue("50");

  await energy.click(); await page.keyboard.press("Control+A"); await page.keyboard.press("Backspace");
  await expect(energy).toHaveValue("");
  await energy.pressSequentially("7.25");
  await expect(energy).toHaveValue("7.25");
  await expect(point(page, 2)).toHaveAttribute("aria-valuetext", "Point 2: position 50%, energy 7.25");
  await page.keyboard.press("Tab"); await expect(energy).toHaveValue("7.25");

  await position.click(); await page.keyboard.press("Control+A"); await page.keyboard.press("Backspace");
  await expect(position).toHaveValue("");
  await position.pressSequentially("30"); await page.keyboard.press("Enter");
  await expect(position).toHaveValue("30");
  await expect(point(page, 2)).toHaveAttribute("aria-valuetext", "Point 2: position 30%, energy 7.25");

  for (const [cell, value] of [[energy, "7.25"], [position, "30"]] as const) {
    await cell.click(); await page.keyboard.press("Control+A"); await page.keyboard.press("Backspace");
    await expect(cell).toHaveValue(""); await page.keyboard.press("Tab");
    await expect(cell).toHaveValue(value);
  }

  await energy.click(); await page.keyboard.press("Control+A"); await page.keyboard.press("Backspace");
  await energy.pressSequentially("15"); await expect(energy).toHaveValue("15");
  await expect(point(page, 2)).toHaveAttribute("aria-valuenow", "10");
  await page.keyboard.press("Enter"); await expect(energy).toHaveValue("10");

  for (const [name, value] of [["Point 1 position %", "0"], ["Point 3 position %", "100"]] as const) {
    const endpoint = page.getByRole("spinbutton", { name, exact: true });
    await expect(endpoint).toHaveAttribute("readonly", "");
    await endpoint.click(); await page.keyboard.press("Control+A"); await page.keyboard.press("Backspace");
    await endpoint.pressSequentially("30"); await page.keyboard.press("Tab");
    await expect(endpoint).toHaveValue(value);
  }
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await button(page, "Generate set").click(); await expect(page).toHaveURL(`/builder/${setId}`);
  expect(state.requests).toHaveLength(1);
  const body = state.requests[0]!.body;
  expect(body).toEqual({ name: "Evening flow", requirements: { ...baseline,
    energyTargets: [{ at: 0, energy: 3 }, { at: 0.3, energy: 10 }, { at: 1, energy: 9 }] } });
});

test("mouse dragging, numeric edits and line insertion produce the exact custom request", async ({ page }) => {
  const state = await curveApi(page);
  await page.goto("/builder"); await custom(page);
  await button(page, "Add point").click();
  await expect(point(page, 2)).toHaveAttribute("aria-valuetext", "Point 2: position 50%, energy 6");
  await point(page, 2).scrollIntoViewIfNeeded();
  const plot = await page.getByRole("group", { name: "Editable energy curve", exact: true }).boundingBox();
  const handle = await point(page, 2).boundingBox();
  if (!plot || !handle) throw new Error("Curve geometry unavailable");
  await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
  await page.mouse.down();
  await page.mouse.move(plot.x + plot.width * 0.65, plot.y + plot.height * 0.35, { steps: 6 });
  await page.mouse.up();
  await expect(point(page, 2)).not.toHaveAttribute("aria-valuetext", "Point 2: position 50%, energy 6");
  await page.getByRole("spinbutton", { name: "Point 2 position %", exact: true }).fill("60");
  await page.getByRole("spinbutton", { name: "Point 2 energy", exact: true }).fill("7.25");
  await expect(point(page, 2)).toHaveAttribute("aria-valuetext", "Point 2: position 60%, energy 7.25");
  await button(page, "Generate set").click();
  await expect(page).toHaveURL(`/builder/${setId}`);
  expect(state.requests[0]!.body).toEqual({ name: "Evening flow", requirements: { ...baseline, energyTargets: [{ at: 0, energy: 3 }, { at: 0.6, energy: 7.25 }, { at: 1, energy: 9 }] } });
  await page.getByRole("tab", { name: "Energy flow", exact: true }).click();
  await expect(page.getByText("Target: Custom journey", { exact: true })).toBeVisible();
  await expect(page.locator(".target-energy")).toHaveAttribute("points", "20,135 356,71.25 580,45");
  await page.getByRole("group", { name: "Editable energy curve", exact: true }).scrollIntoViewIfNeeded();
  const savedPlot = await page.getByRole("group", { name: "Editable energy curve", exact: true }).boundingBox();
  if (!savedPlot) throw new Error("Curve unavailable");
  await page.mouse.click(savedPlot.x + (20 + 0.3 * 560) / 600 * savedPlot.width,
    savedPlot.y + (20 + (10 - 5.125) * 200 / 9) / 240 * savedPlot.height);
  await expect(editor(page).getByRole("slider")).toHaveCount(4);
});

test("keyboard-only editing, focus order, endpoints and add/remove limits", async ({ page }) => {
  const state = await curveApi(page);
  await page.goto("/builder");
  await source(page).focus(); await page.keyboard.press("Home"); await page.keyboard.press("ArrowDown");
  // Select controls use the browser's native keyboard interaction.
  await expect(source(page)).toHaveValue("custom");
  await button(page, "Add point").focus(); await page.keyboard.press("Enter");
  await page.keyboard.press("Tab"); await expect(point(page, 1)).toBeFocused();
  await page.keyboard.press("Tab"); await expect(point(page, 2)).toBeFocused();
  await page.keyboard.press("ArrowRight"); await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Shift+ArrowLeft"); await page.keyboard.press("Shift+ArrowDown");
  await expect(point(page, 2)).toHaveAttribute("aria-valuetext", "Point 2: position 54%, energy 6.9");
  await page.keyboard.press("Home"); await expect(point(page, 1)).toBeFocused();
  await page.keyboard.press("ArrowRight"); await page.keyboard.press("Delete");
  await expect(point(page, 1)).toHaveAttribute("aria-valuetext", "Point 1: position 0%, energy 3");
  await page.keyboard.press("End"); await expect(point(page, 3)).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(point(page, 3)).toHaveAttribute("aria-valuetext", "Point 3: position 100%, energy 9");
  await button(page, "Compare 3 journeys").focus(); await page.keyboard.press("Enter");
  await expect(page.getByRole("article", { name: "Best match", exact: true })).toBeVisible();
  expect(state.requests[0]!.requirements.energyTargets).toEqual([{ at: 0, energy: 3 }, { at: 0.54, energy: 6.9 }, { at: 1, energy: 9 }]);
  await point(page, 2).focus(); await page.keyboard.press("Backspace");
  await expect(editor(page).getByRole("slider")).toHaveCount(2);
  await expect(button(page, "Remove point 1")).toBeDisabled();
  await expect(button(page, "Remove point 2")).toBeDisabled();
  for (let count = 3; count <= 12; count++) {
    await button(page, "Add point").focus(); await page.keyboard.press("Enter");
    await expect(editor(page).getByRole("slider")).toHaveCount(count);
  }
  await expect(button(page, "Add point")).toBeDisabled();
});

test("presets, reset, source switching and navigation protect unsaved changes", async ({ page }) => {
  await curveApi(page); await page.goto("/builder"); await custom(page);
  await page.getByRole("combobox", { name: "Starting preset", exact: true }).selectOption("peakAndCooldown");
  await button(page, "Start from preset").click();
  await expect(point(page, 2)).toHaveAttribute("aria-valuetext", "Point 2: position 70%, energy 9");
  await answerConfirm(page, "dismiss", () => source(page).selectOption("preset"));
  await expect(source(page)).toHaveValue("custom");
  await answerConfirm(page, "dismiss", () => button(page, "Reset curve").click());
  await expect(editor(page).getByRole("slider")).toHaveCount(3);
  await answerConfirm(page, "accept", () => button(page, "Reset curve").click());
  await expect(editor(page).getByRole("slider")).toHaveCount(2);
  await page.getByRole("spinbutton", { name: "Point 1 energy", exact: true }).fill("5");
  await answerConfirm(page, "dismiss", () => page.getByRole("navigation", { name: "Main navigation", exact: true }).getByRole("link", { name: "My Library", exact: true }).click());
  await expect(page).toHaveURL("/builder");
  await answerConfirm(page, "accept", () => source(page).selectOption("profile"));
  await expect(source(page)).toHaveValue("profile");
  await manager(page).getByRole("button", { name: "Club peak", exact: true }).click();
  await expect(point(page, 2)).toHaveAttribute("aria-valuenow", "9");
  await page.getByRole("spinbutton", { name: "Point 2 energy", exact: true }).fill("8");
  await answerConfirm(page, "dismiss", () => manager(page).getByRole("button", { name: "Warm opening", exact: true }).click());
  await expect(point(page, 2)).toHaveAttribute("aria-valuenow", "8");
  await source(page).selectOption("custom"); // Keeps edits when explicitly using them as a custom curve.
  await expect(point(page, 2)).toHaveAttribute("aria-valuenow", "8");
  await answerConfirm(page, "accept", () => page.getByRole("navigation", { name: "Main navigation", exact: true }).getByRole("link", { name: "My Library", exact: true }).click());
  await expect(page).toHaveURL("/library");
});

for (const selected of ["preset", "custom", "profile"] as const) {
  for (const operation of ["generate", "jobs", "journeys", "eligibility", "regenerate"] as const) {
    test(`${selected} source sends exclusive, unchanged requirements to ${operation}`, async ({ page }) => {
      const state = await curveApi(page, operation === "jobs" ? ["setGenerationJobs"] : []);
      if (operation === "regenerate") await page.goto(`/builder/${setId}`); else await page.goto("/builder");
      if (operation === "regenerate") await expect(page.getByRole("heading", { name: "Evening flow", exact: true })).toBeVisible();
      if (selected === "custom") {
        await custom(page); await page.getByRole("spinbutton", { name: "Point 1 energy", exact: true }).fill("4");
      } else if (selected === "profile") await loadPeak(page);
      const expected = selected === "custom" ? { ...baseline, energyTargets: [{ at: 0, energy: 4 }, { at: 1, energy: 9 }] }
        : selected === "profile" ? { ...baseline, energyProfileId: profileId } : baseline;
      if (operation === "regenerate") {
        await button(page, "Regenerate unlocked").click();
        await expect.poll(() => state.requests.length).toBe(1);
        await expect(button(page, "Regenerate unlocked")).toBeEnabled();
      } else if (operation === "journeys") {
        await button(page, "Compare 3 journeys").click();
        await expect(page.getByRole("article", { name: "Best match", exact: true })).toBeVisible();
        if (selected === "custom") {
          await page.getByRole("spinbutton", { name: "Point 1 energy", exact: true }).fill("5");
          await expect(page.getByRole("region", { name: "Journey options", exact: true })).toContainText("Requirements changed");
          await expect(button(page, "Save this journey")).toBeDisabled();
        }
      } else {
        state.noEligible = operation === "eligibility";
        await button(page, "Generate set").click();
        if (operation === "jobs") await expect(page.getByRole("heading", { name: "Generation job", exact: true })).toBeVisible();
        else if (operation === "eligibility") await expect(page.getByRole("region", { name: "Why no tracks matched", exact: true })).toBeVisible();
        else await expect(page).toHaveURL(`/builder/${setId}`);
      }
      await expect.poll(() => state.requests.length).toBe(operation === "eligibility" ? 2 : 1);
      for (const request of state.requests) expect(request.requirements).toEqual(expected);
      const first = state.requests[0]!;
      if (operation === "regenerate") expect(first.body).toEqual({ expectedRevision: 1, requirements: expected });
      if (operation === "generate" || operation === "jobs" || operation === "eligibility") expect(first.body).toEqual({ name: "Evening flow", requirements: expected });
      if (operation === "journeys") expect(first.body).toEqual(expected);
      if (selected === "profile" && (operation === "generate" || operation === "regenerate")) {
        expect(state.saved.requirements?.energyTargets).toEqual(peak);
        expect(state.saved.requirements?.energyProfileId).toBeUndefined();
      }
    });
  }
}

async function swipe(page: Page, x: number, fromY: number, toY: number) {
  const client = await page.context().newCDPSession(page);
  await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y: fromY }] });
  for (let i = 1; i <= 8; i++) {
    await client.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: fromY + (toY - fromY) * i / 8 }] });
    await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())));
  }
  await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await client.detach();
}

test("switching sources uses only the current source and restores unchanged preset bodies", async ({ page }) => {
  const state = await curveApi(page); await page.goto("/builder");
  const compare = async () => {
    await button(page, "Compare 3 journeys").click();
    await expect(page.getByRole("article", { name: "Best match", exact: true })).toBeVisible();
  };
  await compare();
  await custom(page); await page.getByRole("spinbutton", { name: "Point 1 energy", exact: true }).fill("5");
  await compare();
  await answerConfirm(page, "accept", () => source(page).selectOption("preset"));
  await compare(); await loadPeak(page); await compare();
  await source(page).selectOption("custom"); await compare();
  await source(page).selectOption("preset"); await compare();
  expect(state.requests.map((request) => request.requirements)).toEqual([
    baseline, { ...baseline, energyTargets: [{ at: 0, energy: 5 }, { at: 1, energy: 9 }] }, baseline,
    { ...baseline, energyProfileId: profileId }, { ...baseline, energyTargets: peak }, baseline,
  ]);
});

test("saving track edits preserves the unsaved custom curve and its discard guard", async ({ page }) => {
  await curveApi(page); await page.goto(`/builder/${setId}`);
  await expect(page.getByRole("heading", { name: "Evening flow", exact: true })).toBeVisible();
  await custom(page); await page.getByRole("spinbutton", { name: "Point 1 energy", exact: true }).fill("7");
  await button(page, "Lock Opening").click(); await button(page, "Save changes").click();
  await expect(page.locator(".set-main .section-heading")).not.toContainText("Unsaved changes");
  await expect(button(page, "Save changes")).toBeDisabled();
  await expect(source(page)).toHaveValue("custom");
  await expect(point(page, 1)).toHaveAttribute("aria-valuenow", "7");
  await answerConfirm(page, "dismiss", () => source(page).selectOption("preset"));
  await expect(source(page)).toHaveValue("custom");
});

test("mobile touch drag captures the plot while the page scrolls outside, at 360px", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Pixel 7 touch project");
  const state = await curveApi(page); await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/builder"); await custom(page); await button(page, "Add point").click();
  await point(page, 2).evaluate((element) => element.scrollIntoView({ block: "center" }));
  const rect = await point(page, 2).boundingBox(); if (!rect) throw new Error("Point unavailable");
  const scroll = await page.evaluate(() => window.scrollY);
  await swipe(page, rect.x + rect.width / 2, rect.y + rect.height / 2, rect.y + rect.height / 2 - 35);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(scroll);
  await expect(point(page, 2)).not.toHaveAttribute("aria-valuenow", "6");
  const target = await page.getByRole("spinbutton", { name: "Point 2 energy", exact: true }).inputValue();
  // The text/table area has the browser's normal pan behavior.
  const outside = await editor(page).locator("caption").boundingBox(); if (!outside) throw new Error("Table caption unavailable");
  await swipe(page, outside.x + 30, outside.y + 10, outside.y - 90);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(scroll);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await button(page, "Generate set").click(); await expect(page).toHaveURL(`/builder/${setId}`);
  expect(state.requests[0]!.requirements.energyTargets?.[1]?.energy).toBe(Number(target));
});
