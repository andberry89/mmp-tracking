import { afterEach, describe, expect, it, vi } from "vitest";
import { embargoFromInput, embargoInputParts } from "@/utils/task-datetime";

describe("embargo edit times", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("displays a stored UTC timestamp in local time and preserves it when unchanged", () => {
    vi.stubEnv("TZ", "America/Detroit");
    const stored = "2026-12-08T23:01:00.123Z";
    const parts = embargoInputParts(stored);
    expect(parts).toEqual({ date: "2026-12-08", time: "18:01" });
    expect(embargoFromInput(parts.date, parts.time, stored)).toBe(stored);
  });

  it("uses daylight saving time and keeps the local day across midnight", () => {
    vi.stubEnv("TZ", "America/Detroit");
    expect(embargoInputParts("2026-07-01T02:30:00Z")).toEqual({ date: "2026-06-30", time: "22:30" });
  });

  it("returns an edited local time and handles date-only and cleared inputs", () => {
    vi.stubEnv("TZ", "America/Detroit");
    expect(embargoFromInput("2026-12-08", "19:30", "2026-12-08T23:01:00Z")).toBe("2026-12-08T19:30");
    expect(embargoInputParts("2026-12-08")).toEqual({ date: "2026-12-08", time: "" });
    expect(embargoFromInput("", "", "2026-12-08T23:01:00Z")).toBe("");
  });
});
