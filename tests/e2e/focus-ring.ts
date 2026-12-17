import { expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

// The keyboard focus ring colour (`:focus-visible` in styles.css).
const ring = [203, 180, 255] as const;
const reach = 8;

/**
 * Which sides of a control have the focus ring actually painted. A computed outline says nothing about this: a scrolling
 * ancestor can clip it. Each side is judged from screenshot pixels, within a few pixels either side of the control's edge, along
 * the middle half of that edge, so the check does not depend on whether the ring is drawn inside or outside the control.
 * It never scrolls: it reads what is on screen, so a side that is outside the viewport or clipped away counts as not painted.
 */
export async function paintedRingSides(page: Page, control: Locator): Promise<string[]> {
  const box = (await control.boundingBox())!;
  const view = page.viewportSize()!;
  const x = Math.max(0, box.x - reach), y = Math.max(0, box.y - reach);
  const clip = { x, y, width: Math.min(view.width, box.x + box.width + reach) - x, height: Math.min(view.height, box.y + box.height + reach) - y };
  if (clip.width <= 0 || clip.height <= 0) return [];
  const image = (await page.screenshot({ clip, animations: "disabled" })).toString("base64");
  return page.evaluate(async ({ image, width, height, reach, ring, clipWidth, offsetX, offsetY }) => {
    const picture = new Image();
    picture.src = `data:image/png;base64,${image}`;
    await picture.decode();
    const canvas = document.createElement("canvas");
    canvas.width = picture.width;
    canvas.height = picture.height;
    const context = canvas.getContext("2d")!;
    context.drawImage(picture, 0, 0);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    const scale = picture.width / clipWidth;
    // Coordinates are relative to a box `reach` around the control; the picture may start later when the viewport cuts it.
    const isRing = (x: number, y: number) => {
      const column = Math.floor((x - offsetX) * scale), row = Math.floor((y - offsetY) * scale);
      if (column < 0 || row < 0 || column >= canvas.width || row >= canvas.height) return false;
      const offset = (row * canvas.width + column) * 4;
      return ring.every((channel, index) => Math.abs((pixels[offset + index] ?? -99) - channel) <= 8);
    };
    const near = Array.from({ length: reach * 4 }, (_, index) => index / 2);
    const painted = (length: number, at: (along: number, across: number) => boolean) => {
      const samples = Array.from({ length: 9 }, (_, index) => reach + length * (0.25 + index / 16));
      return samples.every((along) => near.some((across) => at(along, across)));
    };
    const outer = { x: width + reach * 2, y: height + reach * 2 };
    return [
      painted(width, (along, across) => isRing(along, across * 2)) ? "top" : "",
      painted(width, (along, across) => isRing(along, outer.y - 0.5 - across * 2)) ? "bottom" : "",
      painted(height, (along, across) => isRing(across * 2, along)) ? "left" : "",
      painted(height, (along, across) => isRing(outer.x - 0.5 - across * 2, along)) ? "right" : "",
    ].filter(Boolean);
  }, { image, width: box.width, height: box.height, reach, ring: [...ring], clipWidth: clip.width,
    offsetX: clip.x - (box.x - reach), offsetY: clip.y - (box.y - reach) });
}

export async function expectFocusRing(page: Page, control: Locator) {
  await expect(control).toBeFocused();
  await expect.poll(() => paintedRingSides(page, control)).toEqual(["top", "bottom", "left", "right"]);
}
