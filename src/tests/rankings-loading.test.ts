import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { useRankingsStore } from "@/stores/rankings";

const database = vi.hoisted(() => {
  const rows: Record<string, Record<string, unknown>[]> = {};
  const ranges: Array<{ table: string; from: number; to: number }> = [];
  return {
    rows,
    ranges,
    from(table: string) {
      const query = {
        select: () => query,
        eq: () => query,
        in: () => query,
        order: () => query,
        range(from: number, to: number) {
          ranges.push({ table, from, to });
          return Promise.resolve({ data: (rows[table] ?? []).slice(from, to + 1), error: null });
        },
      };
      return query;
    },
  };
});
vi.mock("@/lib/supabase", () => ({ supabase: database, isSupabaseConfigured: true }));

describe("Rankings data loading", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    database.ranges.length = 0;
    database.rows.rankings_placements = Array.from({ length: 1001 }, (_, i) => ({
      model_year_vehicle_id: `vehicle-${i}`,
      ranking_year: 2027,
      segment_id: "sports",
      rank_position: i + 1,
      entry_state: "ranked",
      segments: { id: "sports", name: "Sports Cars", body_style: "cars" },
      model_year_vehicles: { model_year: 2027, rating: 9, public_url: null, models: { name: `Model ${i}`, makes: { name: "Acme" } } },
    }));
    database.rows.model_year_vehicle_awards = Array.from({ length: 1001 }, (_, i) => ({
      model_year_vehicle_id: `vehicle-${i}`,
      award_year: 2027,
      award_type: "ten_best",
    }));
  });

  it("loads placements and awards beyond the database's first 1,000 rows", async () => {
    const store = useRankingsStore();
    await store.load(2027);

    expect(store.error).toBeNull();
    expect(store.entries).toHaveLength(1001);
    expect(store.entries.find((entry) => entry.vehicleId === "vehicle-1000")?.awards.ten_best).toEqual([2027]);
    expect(database.ranges).toContainEqual({ table: "rankings_placements", from: 1000, to: 1999 });
    expect(database.ranges).toContainEqual({ table: "model_year_vehicle_awards", from: 1000, to: 1999 });
  });

  it("loads a vehicle's award after 1,000 historical awards from other vehicles", async () => {
    database.rows.rankings_placements = (database.rows.rankings_placements ?? []).slice(0, 26);
    database.rows.model_year_vehicle_awards = [
      ...Array.from({ length: 1000 }, (_, i) => ({
        model_year_vehicle_id: `vehicle-${Math.floor(i / 40)}`, award_year: 1988 + (i % 40), award_type: "editors_choice",
      })),
      { model_year_vehicle_id: "vehicle-25", award_year: 2027, award_type: "ten_best" },
    ];
    const store = useRankingsStore();
    await store.load(2027);
    expect(store.entries.find((entry) => entry.vehicleId === "vehicle-25")?.awards.ten_best).toEqual([2027]);
  });
});
