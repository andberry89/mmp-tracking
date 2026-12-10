import { afterEach, describe, expect, it, vi } from "vitest";
import { createRealtimeRefresh } from "@/utils/realtime-refresh";

describe("Realtime refresh batching", () => {
  afterEach(() => vi.useRealTimers());

  it("turns a burst of hundreds of events into one refresh", async () => {
    vi.useFakeTimers();
    const refresh = vi.fn(async () => {});
    const batch = createRealtimeRefresh(refresh);
    for (let i = 0; i < 500; i++) batch.schedule();
    await vi.advanceTimersByTimeAsync(300);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("runs one follow-up for events received while a refresh is in progress", async () => {
    vi.useFakeTimers();
    let finish: (() => void) | undefined;
    const refresh = vi.fn().mockImplementationOnce(() => new Promise<void>((resolve) => { finish = resolve; })).mockResolvedValue(undefined);
    const batch = createRealtimeRefresh(refresh);
    batch.schedule();
    await vi.advanceTimersByTimeAsync(300);
    for (let i = 0; i < 50; i++) batch.schedule();
    await vi.advanceTimersByTimeAsync(300);
    expect(refresh).toHaveBeenCalledTimes(1);
    finish?.();
    await vi.advanceTimersByTimeAsync(300);
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it("does not refresh after a subscription is stopped", async () => {
    vi.useFakeTimers();
    const refresh = vi.fn(async () => {});
    const batch = createRealtimeRefresh(refresh);
    batch.schedule();
    batch.cancel();
    batch.schedule();
    await vi.advanceTimersByTimeAsync(1000);
    expect(refresh).not.toHaveBeenCalled();
  });
});
