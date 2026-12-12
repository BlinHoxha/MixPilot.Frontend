import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { button, curveApi, custom, loadPeak, manager, peak, point, profileId, setId, source } from "./curve-fixtures";

const dialog = (page: Page, name: string) => page.getByRole("dialog", { name, exact: true });
async function confirmName(page: Page, title: string, name: string) {
  const modal = dialog(page, title);
  await modal.getByRole("textbox", { name: "Profile name", exact: true }).fill(name);
  await modal.getByRole("button", { name: "Confirm profile", exact: true }).click();
}

test("create, update, rename, duplicate and confirm deletion use revisions and idempotency", async ({ page }) => {
  const state = await curveApi(page); await page.goto("/builder"); await custom(page);
  await button(page, "Add point").click();
  await button(page, "Save as profile").click();
  await confirmName(page, "Save curve as profile", "  My journey  ");
  await expect(dialog(page, "Save curve as profile")).toHaveCount(0);
  await expect(manager(page)).toContainText("Selected: My journey · Revision 1");
  await expect(source(page)).toHaveValue("profile");
  expect(state.writes[0]!.body).toEqual({ name: "My journey", expectedRevision: 0, points: [{ at: 0, energy: 3 }, { at: 0.5, energy: 6 }, { at: 1, energy: 9 }] });
  expect(state.writes[0]!.key).toBeTruthy();
  await page.getByRole("spinbutton", { name: "Point 2 energy", exact: true }).fill("7.25");
  await button(page, "Generate set").click();
  await expect(page.getByRole("alert")).toContainText("Save your profile changes");
  expect(state.requests).toEqual([]);
  await button(page, "Save profile").click();
  await dialog(page, "Save profile").getByRole("button", { name: "Confirm profile", exact: true }).click();
  await expect(manager(page)).toContainText("Revision 2");
  expect(state.writes[1]!.body).toMatchObject({ expectedRevision: 1 });
  expect((state.writes[1]!.body!.points as typeof peak)[1]!.energy).toBe(7.25);
  await button(page, "Rename profile").click(); await confirmName(page, "Rename profile", "Renamed journey");
  await expect(manager(page)).toContainText("Selected: Renamed journey · Revision 3");
  expect(state.writes[2]!.body).toMatchObject({ expectedRevision: 2, name: "Renamed journey" });
  await button(page, "Duplicate profile").click(); await confirmName(page, "Duplicate profile", "Journey copy");
  await expect(manager(page)).toContainText("Selected: Journey copy · Revision 1");
  expect(state.writes[3]!.body).toEqual({ name: "Journey copy" });
  expect(state.writes[3]!.path).toMatch(/\/duplicate$/);
  expect(state.writes[3]!.key).toBeTruthy();
  const count = state.profiles.length;
  await button(page, "Delete profile").click();
  await expect(dialog(page, "Delete profile")).toContainText("Journey copy");
  await dialog(page, "Delete profile").getByRole("button", { name: "Cancel", exact: true }).click();
  expect(state.profiles).toHaveLength(count);
  await button(page, "Delete profile").click();
  await dialog(page, "Delete profile").getByRole("button", { name: "Confirm delete profile", exact: true }).click();
  await expect(dialog(page, "Delete profile")).toHaveCount(0);
  await expect(manager(page).getByRole("button", { name: "Journey copy", exact: true })).toHaveCount(0);
  await expect(page.getByRole("status").filter({ hasText: "selected profile was deleted or is unavailable" })).toBeVisible();
  expect(state.writes[4]).toMatchObject({ method: "DELETE", revision: "1", body: null });
  await expect(button(page, "Save profile")).toBeDisabled();
});

for (const action of ["create", "rename", "duplicate"] as const) {
  test(`${action} name conflict is inline, leaves the dialog open and allows correction`, async ({ page }) => {
    const state = await curveApi(page); await page.goto("/builder");
    if (action === "create") await custom(page); else await loadPeak(page);
    const title = action === "create" ? "Save curve as profile" : action === "rename" ? "Rename profile" : "Duplicate profile";
    await button(page, action === "create" ? "Save as profile" : title).click();
    state.writeStatus = "energy_profile_name_conflict";
    await confirmName(page, title, "Existing name");
    await expect(dialog(page, title).getByRole("alert")).toContainText("An energy profile with this name already exists.");
    await expect(dialog(page, title).getByRole("textbox", { name: "Profile name", exact: true })).toHaveValue("Existing name");
    state.writeStatus = "";
    await confirmName(page, title, "Unique name");
    await expect(dialog(page, title)).toHaveCount(0);
    await expect(manager(page)).toContainText("Selected: Unique name");
    expect(state.writes).toHaveLength(2);
  });
}

for (const action of ["Save profile", "Rename profile", "Delete profile"] as const) {
  test(`${action} revision conflict requires an explicit reload and never overwrites`, async ({ page }) => {
    const state = await curveApi(page); await page.goto("/builder"); await loadPeak(page);
    if (action === "Save profile") await page.getByRole("spinbutton", { name: "Point 2 energy", exact: true }).fill("8");
    await button(page, action).click();
    state.profiles[0] = { ...state.profiles[0]!, name: "Edited elsewhere", revision: 2, points: [{ at: 0, energy: 2 }, { at: 1, energy: 7 }] };
    state.writeStatus = "revision_conflict";
    await dialog(page, action).getByRole("button", { name: action === "Delete profile" ? "Confirm delete profile" : "Confirm profile", exact: true }).click();
    await expect(dialog(page, action).getByRole("alert")).toContainText("changed elsewhere");
    await expect(dialog(page, action).getByRole("button", { name: action === "Delete profile" ? "Confirm delete profile" : "Confirm profile", exact: true })).toBeDisabled();
    expect(state.writes).toHaveLength(1);
    if (action === "Save profile") page.once("dialog", (native) => native.accept());
    await dialog(page, action).getByRole("button", { name: "Reload latest", exact: true }).click();
    await expect(dialog(page, action)).toHaveCount(0);
    await expect(manager(page)).toContainText("Selected: Edited elsewhere · Revision 2");
    await expect(manager(page).getByRole("button", { name: "Edited elsewhere", exact: true })).toBeVisible();
    await expect(point(page, 2)).toHaveAttribute("aria-valuenow", "7");
    expect(state.writes).toHaveLength(1);
  });
}

test("validation, loading, paging, empty list and list retry states", async ({ page }) => {
  const state = await curveApi(page); state.holdList = true; state.profiles = [];
  await page.goto("/builder"); await custom(page);
  await expect(manager(page).getByRole("status")).toHaveText("Loading energy profiles…");
  state.releaseList();
  await expect(manager(page)).toContainText("No saved energy profiles yet.");
  // Page 1 is fresh in the query cache; fail the first request for uncached page 2.
  state.listStatus = 400;
  await manager(page).getByRole("button", { name: "Next", exact: true }).click();
  await expect(manager(page).getByRole("alert")).toContainText("Profiles unavailable.");
  state.listStatus = 200;
  await manager(page).getByRole("button", { name: "Retry", exact: true }).click();
  await expect(manager(page).getByRole("alert")).toHaveCount(0);
  await expect(manager(page)).toContainText("Page 2 of 2");
  expect(state.pageNumbers).toContain(2);
  await button(page, "Save as profile").click();
  await confirmName(page, "Save curve as profile", "  ");
  await expect(dialog(page, "Save curve as profile").getByRole("alert")).toContainText("Name must contain 1 to 100 characters");
  expect(state.writes).toEqual([]);
  await dialog(page, "Save curve as profile").getByRole("button", { name: "Cancel", exact: true }).click();
  await manager(page).getByRole("button", { name: "Previous", exact: true }).click();
  await expect(manager(page)).toContainText("Page 1 of 2");
});

for (const status of [404, 503]) {
  test(`selected profile unavailable (${status}) is cleared and can be replaced`, async ({ page }) => {
    const state = await curveApi(page); await page.goto("/builder"); await loadPeak(page);
    state.getStatus = status;
    if (status === 404) state.profiles = state.profiles.filter((profile) => profile.id !== profileId);
    // Re-load deliberately, so this check has no dependence on focus/refetch timing.
    await manager(page).getByRole("button", { name: "Club peak", exact: true }).click();
    await expect(page.getByRole("status").filter({ hasText: "selected profile was deleted or is unavailable" })).toBeVisible();
    await expect(button(page, "Save profile")).toBeDisabled();
    await button(page, "Generate set").click();
    await expect(page.getByRole("alert").filter({ hasText: "Choose an available saved profile." })).toBeVisible();
    expect(state.requests).toEqual([]);
    state.getStatus = 200;
    await manager(page).getByRole("button", { name: "Warm opening", exact: true }).click();
    await expect(manager(page)).toContainText("Selected: Warm opening");
    await expect(page.getByRole("status").filter({ hasText: "selected profile was deleted or is unavailable" })).toHaveCount(0);
  });
}

test("deleted during update refreshes the list and prevents retrying a stale revision", async ({ page }) => {
  const state = await curveApi(page); await page.goto("/builder"); await loadPeak(page);
  await button(page, "Rename profile").click();
  state.profiles = state.profiles.filter((profile) => profile.id !== profileId); state.writeStatus = "not_found";
  await confirmName(page, "Rename profile", "Gone");
  await expect(dialog(page, "Rename profile")).toContainText("The profile was deleted or is unavailable.");
  await expect(dialog(page, "Rename profile").getByRole("button", { name: "Confirm profile", exact: true })).toBeDisabled();
  await expect(manager(page).getByRole("button", { name: "Club peak", exact: true })).toHaveCount(0);
  expect(state.writes).toHaveLength(1);
});

test("network failure allows an explicit retry with the same create idempotency key", async ({ page }) => {
  const state = await curveApi(page); await page.goto("/builder"); await custom(page);
  await button(page, "Save as profile").click(); state.nextWriteNetworkError = true;
  await confirmName(page, "Save curve as profile", "Retry journey");
  await expect(dialog(page, "Save curve as profile").getByRole("alert")).toContainText("Cannot reach MixPilot.");
  await dialog(page, "Save curve as profile").getByRole("button", { name: "Confirm profile", exact: true }).click();
  await expect(dialog(page, "Save curve as profile")).toHaveCount(0);
  await expect(manager(page)).toContainText("Selected: Retry journey");
  expect(state.writes).toHaveLength(2);
  expect(state.writes[0]!.key).toBeTruthy();
  expect(state.writes[1]!.key).toBe(state.writes[0]!.key);
});

test("profile deleted between selection and generation is cleared, and a different profile can be used", async ({ page }) => {
  const state = await curveApi(page); await page.goto("/builder"); await loadPeak(page);
  state.profiles = state.profiles.filter((profile) => profile.id !== profileId);
  await button(page, "Generate set").click();
  await expect(page.getByRole("status").filter({ hasText: "selected profile was deleted or is unavailable" })).toBeVisible();
  await expect(button(page, "Save profile")).toBeDisabled();
  await manager(page).getByRole("button", { name: "Warm opening", exact: true }).click();
  await expect(manager(page)).toContainText("Selected: Warm opening");
  await button(page, "Compare 3 journeys").click();
  await expect(page.getByRole("article", { name: "Best match", exact: true })).toBeVisible();
  expect(state.requests[1]!.requirements.energyProfileId).toBe("22222222-2222-4222-8222-222222222222");
});

test("saving a profile revision invalidates an earlier journey preview with the same profile id", async ({ page }) => {
  const state = await curveApi(page); await page.goto("/builder"); await loadPeak(page);
  await button(page, "Compare 3 journeys").click();
  await expect(button(page, "Save this journey")).toBeEnabled();
  await page.getByRole("spinbutton", { name: "Point 2 energy", exact: true }).fill("8");
  await expect(button(page, "Save this journey")).toBeDisabled();
  await button(page, "Save profile").click();
  await dialog(page, "Save profile").getByRole("button", { name: "Confirm profile", exact: true }).click();
  await expect(manager(page)).toContainText("Revision 2");
  await expect(button(page, "Save this journey")).toBeDisabled();
  await button(page, "Compare 3 journeys").click();
  await expect(button(page, "Save this journey")).toBeEnabled();
  expect(state.requests.map((request) => request.requirements.energyProfileId)).toEqual([profileId, profileId]);
});

test("saved sets keep their custom target line after editing the originating profile", async ({ page }) => {
  const state = await curveApi(page); await page.goto("/builder"); await loadPeak(page);
  await button(page, "Generate set").click(); await expect(page).toHaveURL(`/builder/${setId}`);
  await loadPeak(page);
  await page.getByRole("spinbutton", { name: "Point 2 energy", exact: true }).fill("8");
  await button(page, "Save profile").click();
  await dialog(page, "Save profile").getByRole("button", { name: "Confirm profile", exact: true }).click();
  await expect(manager(page)).toContainText("Revision 2");
  await page.getByRole("tab", { name: "Energy flow", exact: true }).click();
  await expect(page.getByText("Target: Custom journey", { exact: true })).toBeVisible();
  await expect(page.locator(".target-energy")).toHaveAttribute("points", "20,120 300,45 580,120");
  expect(state.saved.requirements?.energyTargets).toEqual(peak);
  expect(state.profiles.find((profile) => profile.id === profileId)!.points?.[1]?.energy).toBe(8);
});
