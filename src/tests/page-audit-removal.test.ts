import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { usePageAuditStore, type PageAuditEntry } from "@/stores/pageAudit";

const database = vi.hoisted(() => {
  const maybeSingle = vi.fn();
  const select = vi.fn(() => ({ maybeSingle }));
  const eq = vi.fn(() => ({ select }));
  const remove = vi.fn(() => ({ eq }));
  const from = vi.fn(() => ({ delete: remove }));
  return { from, remove, eq, select, maybeSingle };
});

vi.mock("@/lib/supabase", () => ({ supabase: database, isSupabaseConfigured: true }));

const entry = (id: string): PageAuditEntry => ({
  id, modelYearVehicleId: `vehicle-${id}`, modelYear: 2026,
  make: "Hyundai", model: "Ioniq 6 N", segment: "Cars", rating: 8,
  publicUrl: "https://example.com/page", pageStatus: "", checklist: {},
  awards: { tenBest: false, editorsChoice: false, evOfTheYear: false },
  authorId: null, authorName: "", auditorInitials: "", auditedAt: "",
  doubleCheckInfo: false, auditNotes: "",
});

describe("Page Audit removal", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
  });

  it("deletes only the selected audit and leaves the other entries visible", async () => {
    const store = usePageAuditStore();
    store.entries = [entry("remove"), entry("keep")];
    database.maybeSingle.mockResolvedValue({ data: { id: "remove" }, error: null });

    await store.removeEntry("remove");

    expect(database.from).toHaveBeenCalledExactlyOnceWith("page_audit_entries");
    expect(database.eq).toHaveBeenCalledExactlyOnceWith("id", "remove");
    expect(store.entries.map((item) => item.id)).toEqual(["keep"]);
  });

  it("keeps the row and reports a rejected or unauthorized deletion", async () => {
    const store = usePageAuditStore();
    store.entries = [entry("keep")];
    database.maybeSingle.mockResolvedValue({ data: null, error: { message: "Permission denied" } });

    await expect(store.removeEntry("keep")).rejects.toMatchObject({ message: "Permission denied" });
    expect(store.entries.map((item) => item.id)).toEqual(["keep"]);
    expect(store.error).toBe("Permission denied");
    expect(store.isSaving).toBe(false);
  });

  it("does not report success if the database deletes no row", async () => {
    const store = usePageAuditStore();
    store.entries = [entry("keep")];
    database.maybeSingle.mockResolvedValue({ data: null, error: null });

    await expect(store.removeEntry("keep")).rejects.toThrow("could not be removed");
    expect(store.entries).toHaveLength(1);
  });
});
