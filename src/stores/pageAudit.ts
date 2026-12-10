import { defineStore } from "pinia";
import { ref } from "vue";

import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import { fetchAllPages, firstRelation, relationToArray } from "@/lib/supabase-data";
import { useCatalogStore, type ModelYearVehicleOption } from "@/stores/catalog";
import { formatModelName } from "@/utils/format-model-name";
import { createRealtimeRefresh } from "@/utils/realtime-refresh";

export type AuditChecklist = Record<string, string>;
export interface AuditAwards { tenBest: boolean; editorsChoice: boolean; evOfTheYear: boolean }

export interface PageAuditEntry {
  id: string;
  modelYearVehicleId: string;
  authorId: string | null;
  authorName: string;
  modelYear: number;
  make: string;
  model: string;
  segment: string;
  rating: number | null;
  publicUrl: string;
  pageStatus: string;
  checklist: AuditChecklist;
  awards: AuditAwards;
  auditorInitials: string;
  auditedAt: string;
  doubleCheckInfo: boolean;
  auditNotes: string;
}

export interface PageAuditInput {
  vehicle: ModelYearVehicleOption;
  pageStatus: string;
  publicUrl: string;
  checklist: AuditChecklist;
  awards: AuditAwards;
  rating: number | null;
  authorId: string | null;
  authorName: string;
  auditorInitials: string;
  auditedAt: string;
  doubleCheckInfo: boolean;
  auditNotes: string;
}

type DbPageAuditEntry = {
  id: string;
  model_year_vehicle_id: string;
  author_id: string | null;
  author_names: string;
  authors: { label: string } | { label: string }[] | null;
  page_status: string;
  checklist: AuditChecklist | null;
  awards: AuditAwards | null;
  auditor_initials: string;
  audited_at: string | null;
  double_check_info: boolean;
  audit_notes: string;
  model_year_vehicles: {
    model_year: number;
    public_url: string | null;
    rating: number | string | null;
    models: { name: string; makes: { name: string } | { name: string }[] | null } | { name: string; makes: { name: string } | { name: string }[] | null }[];
    model_year_vehicle_segments: Array<{ segments: { name: string } | { name: string }[] | null }>;
  } | {
    model_year: number;
    public_url: string | null;
    rating: number | string | null;
    models: { name: string; makes: { name: string } | { name: string }[] | null } | { name: string; makes: { name: string } | { name: string }[] | null }[];
    model_year_vehicle_segments: Array<{ segments: { name: string } | { name: string }[] | null }>;
  }[];
};

export const usePageAuditStore = defineStore("pageAudit", () => {
  const catalog = useCatalogStore();
  const entries = ref<PageAuditEntry[]>([]);
  const deadModelYearVehicleIds = ref<string[]>([]);
  const selectedYear = ref<number | null>(null);
  const isLoading = ref(false);
  const isSaving = ref(false);
  const error = ref<string | null>(null);
  let realtimeChannel: ReturnType<NonNullable<typeof supabase>["channel"]> | null = null;
  let realtimeRefresh: ReturnType<typeof createRealtimeRefresh> | null = null;

  async function load(year = selectedYear.value ?? undefined) {
    isLoading.value = true;
    error.value = null;
    try {
      if (!supabase || !isSupabaseConfigured) {
        selectedYear.value = year ?? catalog.modelYearRecords.find((item) => item.isDefault)?.year ?? catalog.modelYears[0] ?? null;
        entries.value = [];
        deadModelYearVehicleIds.value = [];
        return;
      }
      selectedYear.value = year ?? catalog.modelYearRecords.find((item) => item.isDefault)?.year ?? catalog.modelYears[0] ?? null;
      if (selectedYear.value === null) { entries.value = []; deadModelYearVehicleIds.value = []; return; }
      const client = supabase;
      const modelYear = selectedYear.value;
      const [rows, deadRows] = await Promise.all([
        fetchAllPages((from, to) => client
          .from("page_audit_entries")
          .select("id, model_year_vehicle_id, author_id, author_names, authors(label), page_status, checklist, awards, auditor_initials, audited_at, double_check_info, audit_notes, model_year_vehicles!inner(model_year, public_url, rating, models!inner(name, makes!inner(name)), model_year_vehicle_segments(segments(name)))")
          .eq("model_year_vehicles.model_year", modelYear)
          .order("id")
          .range(from, to)),
        fetchAllPages((from, to) => client
          .from("changeover_entries")
          .select("model_year_vehicle_id, model_year_vehicles!inner(model_year)")
          .eq("status", "dead")
          .eq("model_year_vehicles.model_year", modelYear)
          .order("model_year_vehicle_id")
          .range(from, to)),
      ]);
      const deadIds = new Set((deadRows as unknown as Array<{ model_year_vehicle_id: string }>).map((row) => row.model_year_vehicle_id));
      deadModelYearVehicleIds.value = [...deadIds];
      entries.value = (rows as unknown as DbPageAuditEntry[])
        .filter((row) => !deadIds.has(row.model_year_vehicle_id))
        .map(mapPageAuditRow);
    } catch (reason) {
      entries.value = [];
      deadModelYearVehicleIds.value = [];
      error.value = reason instanceof Error ? reason.message : "Unable to load Page Audit data.";
    } finally {
      isLoading.value = false;
    }
  }

  async function save(input: PageAuditInput, entry?: PageAuditEntry) {
    isSaving.value = true;
    error.value = null;
    const payload = {
      model_year_vehicle_id: input.vehicle.id,
      author_id: input.authorId,
      author_names: input.authorName.trim(),
      page_status: input.pageStatus.trim(),
      checklist: input.checklist,
      awards: input.awards,
      auditor_initials: input.auditorInitials.trim(),
      audited_at: input.auditedAt || null,
      double_check_info: input.doubleCheckInfo,
      audit_notes: input.auditNotes.trim(),
    };
    try {
      if (!supabase || !isSupabaseConfigured) {
        throw new Error("Page Audit changes require the configured Supabase database.");
      }
      if (deadModelYearVehicleIds.value.includes(input.vehicle.id)) {
        throw new Error("A vehicle marked Dead in Changeover cannot be added to Page Audit.");
      }
      await catalog.saveModelYearRating(input.vehicle.id, input.rating);
      await catalog.saveModelYearPublicUrl(input.vehicle.id, input.publicUrl);
      const result = entry
        ? await supabase.from("page_audit_entries").update(payload).eq("id", entry.id)
        : await supabase.from("page_audit_entries").insert(payload);
      if (result.error) throw result.error;
      await load(selectedYear.value ?? undefined);
    } catch (reason) {
      error.value = reason instanceof Error ? reason.message : "Unable to save this Page Audit entry.";
      throw reason;
    } finally {
      isSaving.value = false;
    }
  }

  async function addVehicle(vehicle: ModelYearVehicleOption) {
    const empty: PageAuditInput = {
      vehicle,
      pageStatus: "",
      publicUrl: vehicle.publicUrl ?? "",
      checklist: {},
      awards: { tenBest: false, editorsChoice: false, evOfTheYear: false },
      rating: vehicle.rating,
      authorId: null,
      authorName: "",
      auditorInitials: "",
      auditedAt: "",
      doubleCheckInfo: false,
      auditNotes: "",
    };
    await save(empty);
  }

  async function removeEntry(id: string) {
    isSaving.value = true;
    error.value = null;
    try {
      if (!supabase || !isSupabaseConfigured) {
        throw new Error("Removing a Page Audit entry requires the configured Supabase database.");
      }
      const result = await supabase.from("page_audit_entries").delete().eq("id", id).select("id").maybeSingle();
      if (result.error) throw result.error;
      if (!result.data) throw new Error("The audit could not be removed. It may have already been removed or you may not have permission.");
      entries.value = entries.value.filter((entry) => entry.id !== id);
    } catch (reason) {
      error.value = reason instanceof Error ? reason.message
        : typeof reason === "object" && reason !== null && "message" in reason && typeof reason.message === "string"
          ? reason.message : "Unable to remove this Page Audit entry.";
      throw reason;
    } finally {
      isSaving.value = false;
    }
  }

  function subscribeToChanges() {
    if (!supabase || !isSupabaseConfigured || realtimeChannel) return;
    realtimeRefresh = createRealtimeRefresh(() => load());
    const batch = realtimeRefresh;
    const refresh = () => batch.schedule();
    realtimeChannel = supabase.channel("page-audit-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "page_audit_entries" }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "model_year_vehicle_awards" }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "model_year_vehicles" }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "changeover_entries" }, refresh)
      .subscribe();
  }

  function stopRealtime() {
    realtimeRefresh?.cancel();
    realtimeRefresh = null;
    if (supabase && realtimeChannel) void supabase.removeChannel(realtimeChannel);
    realtimeChannel = null;
  }

  return { entries, deadModelYearVehicleIds, selectedYear, isLoading, isSaving, error, load, save, addVehicle, removeEntry, subscribeToChanges, stopRealtime };
});

export function mapPageAuditRow(row: DbPageAuditEntry): PageAuditEntry {
  const vehicle = firstRelation(row.model_year_vehicles);
  const model = vehicle ? firstRelation(vehicle.models) : null;
  const make = model ? firstRelation(model.makes) : null;
  const segmentNames = vehicle?.model_year_vehicle_segments
    .flatMap((assignment) => relationToArray(assignment.segments))
    .map((segment) => segment.name) ?? [];
  return {
    id: row.id,
    modelYearVehicleId: row.model_year_vehicle_id,
    authorId: row.author_id,
    authorName: firstRelation(row.authors)?.label ?? row.author_names ?? "",
    modelYear: vehicle?.model_year ?? 0,
    make: make?.name ?? "",
    model: model ? formatModelName(model.name) : "",
    segment: segmentNames.join(", "),
    rating: vehicle?.rating === null || vehicle?.rating === undefined ? null : Number(vehicle.rating),
    publicUrl: vehicle?.public_url ?? "",
    pageStatus: row.page_status ?? "",
    checklist: row.checklist ?? {},
    awards: { tenBest: Boolean(row.awards?.tenBest), editorsChoice: Boolean(row.awards?.editorsChoice), evOfTheYear: Boolean(row.awards?.evOfTheYear) },
    auditorInitials: row.auditor_initials ?? "",
    auditedAt: row.audited_at ?? "",
    doubleCheckInfo: row.double_check_info,
    auditNotes: row.audit_notes ?? "",
  };
}
