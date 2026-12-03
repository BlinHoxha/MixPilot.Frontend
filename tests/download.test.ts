import { afterEach, expect, it, vi } from "vitest";
import { downloadFile } from "../apps/web/src/core/download";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it.each([false, true])("downloads UTF-8 content and releases its link and URL (click fails: %s)", async (fails) => {
  vi.useFakeTimers();
  const content = "#EXTM3U\nÉté – 夜\nC:\\Music\\Été.mp3\n";
  const link = { href: "", download: "", click: vi.fn(() => {
    if (fails) throw new Error("Download failed");
  }), remove: vi.fn() };
  const appendChild = vi.fn();
  const createElement = vi.fn(() => link);
  vi.stubGlobal("document", { createElement, body: { appendChild } });
  const create = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:export");
  const revoke = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
  const invoke = () => downloadFile(content, "audio/x-mpegurl", "Été v2.m3u8");
  if (fails) expect(invoke).toThrow("Download failed");
  else invoke();
  const blob = create.mock.calls[0]![0] as Blob;
  expect(blob.type).toBe("audio/x-mpegurl");
  expect(await blob.text()).toBe(content);
  expect(createElement).toHaveBeenCalledWith("a");
  expect(appendChild).toHaveBeenCalledWith(link);
  expect(link.href).toBe("blob:export");
  expect(link.download).toBe("Été v2.m3u8");
  expect(link.click).toHaveBeenCalledOnce();
  expect(link.remove).toHaveBeenCalledOnce();
  expect(revoke).not.toHaveBeenCalled();
  await vi.runAllTimersAsync();
  expect(revoke).toHaveBeenCalledExactlyOnceWith("blob:export");
});
