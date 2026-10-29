import { act, renderHook } from "@testing-library/react";
import { useAutosave } from "./useAutosave";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

test("autosave debounces and shows saving then saved", async () => {
  let resolve!: () => void;
  const save = vi.fn(() => new Promise<void>((r) => { resolve = r; }));
  const { result, rerender } = renderHook(({ v }) => useAutosave({ value: v, save, delayMs: 1500 }), { initialProps: { v: "a" } });
  expect(result.current.state).toBe("saved");
  rerender({ v: "ab" });
  rerender({ v: "abc" });
  expect(result.current.state).toBe("unsaved");
  await act(async () => { vi.advanceTimersByTime(1499); });
  expect(save).not.toHaveBeenCalled();
  await act(async () => { vi.advanceTimersByTime(1); });
  expect(save).toHaveBeenCalledTimes(1);
  expect(save).toHaveBeenCalledWith("abc");
  expect(result.current.state).toBe("saving");
  await act(async () => { resolve(); });
  expect(result.current.state).toBe("saved");
});

test("shows unsaved state when save fails and retries", async () => {
  const save = vi.fn().mockRejectedValueOnce(new Error("network")).mockResolvedValueOnce(undefined);
  const { result, rerender } = renderHook(({ v }) => useAutosave({ value: v, save, delayMs: 1000, retryMs: 5000 }), { initialProps: { v: 1 } });
  rerender({ v: 2 });
  await act(async () => { vi.advanceTimersByTime(1000); });
  expect(result.current.state).toBe("error");
  await act(async () => { vi.advanceTimersByTime(5000); });
  expect(save).toHaveBeenCalledTimes(2);
  expect(result.current.state).toBe("saved");
});

test("warns before unload when there are unsaved changes", async () => {
  const save = vi.fn().mockResolvedValue(undefined);
  const { rerender } = renderHook(({ v }) => useAutosave({ value: v, save, delayMs: 1000 }), { initialProps: { v: "x" } });
  rerender({ v: "y" });
  const ev = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(ev);
  expect(ev.defaultPrevented).toBe(true);
});

test("saveNow flushes pending changes immediately", async () => {
  const save = vi.fn().mockResolvedValue(undefined);
  const { result, rerender } = renderHook(({ v }) => useAutosave({ value: v, save, delayMs: 10000 }), { initialProps: { v: "x" } });
  rerender({ v: "y" });
  await act(async () => { await result.current.saveNow(); });
  expect(save).toHaveBeenCalledWith("y");
  expect(result.current.state).toBe("saved");
});

test("flushes pending changes when the editor unmounts", async () => {
  const save = vi.fn().mockResolvedValue(undefined);
  const { rerender, unmount } = renderHook(({ v }) => useAutosave({ value: v, save, delayMs: 1500 }), { initialProps: { v: "a" } });
  rerender({ v: "ab" });
  unmount();
  expect(save).toHaveBeenCalledWith("ab");
});

test("marks the app dirty while changes are unsaved", async () => {
  const { isDirty } = await import("@/lib/unsavedGuard");
  const save = vi.fn().mockResolvedValue(undefined);
  const { rerender } = renderHook(({ v }) => useAutosave({ value: v, save, delayMs: 1000 }), { initialProps: { v: "a" } });
  expect(isDirty()).toBe(false);
  rerender({ v: "b" });
  expect(isDirty()).toBe(true);
  await act(async () => { vi.advanceTimersByTime(1000); });
  expect(isDirty()).toBe(false);
});
