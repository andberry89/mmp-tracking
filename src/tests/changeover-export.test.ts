import { describe, expect, it } from "vitest";
import type { ChangeoverEntry, ChangeoverStatus } from "@/stores/changeover";
import { changeoverExportHeaders, changeoverExportRows } from "@/utils/changeover-export";

const entry = (overrides: Partial<ChangeoverEntry> = {}): ChangeoverEntry => ({
  id: "entry", modelYearVehicleId: "vehicle", modelId: "model", makeId: "make",
  modelYear: 2028, make: "Hyundai", model: "Ioniq", segment: "Electric Cars",
  status: "published", assignedAuthorId: null, author: "", isOpen: true,
  notes: "A long note, including the full text.\nSecond line.",
  publicUrl: "https://example.com/page", resourceUrl: "https://example.com/resource",
  sourceProvenance: [], ...overrides,
});

describe("Changeover export", () => {
  it("includes full notes, readable status, and separate page and resource URLs in the supplied row order", () => {
    const labels: Partial<Record<ChangeoverStatus, string>> = { published: "Published", awaiting_info: "Awaiting Info" };
    const rows = changeoverExportRows([
      entry(),
      entry({ model: "Second", status: "awaiting_info", author: "Joey Capparella", isOpen: false, publicUrl: "" }),
    ], (status) => labels[status] ?? status);

    expect(changeoverExportHeaders).toEqual(["Make", "Model", "Model Year", "Segment", "Status", "Author", "Notes", "Published Page URL", "Resource URL"]);
    expect(rows[0]).toEqual(["Hyundai", "Ioniq", 2028, "Electric Cars", "Published", "OPEN", "A long note, including the full text.\nSecond line.", "https://example.com/page", "https://example.com/resource"]);
    expect(rows[1]?.slice(0, 6)).toEqual(["Hyundai", "Second", 2028, "Electric Cars", "Awaiting Info", "Joey Capparella"]);
  });
});
