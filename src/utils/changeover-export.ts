import type { ChangeoverEntry, ChangeoverStatus } from "@/stores/changeover";
import type { ExportCell } from "@/utils/table-export";

export const changeoverExportHeaders = [
  "Make", "Model", "Model Year", "Segment", "Status", "Author", "Notes", "Published Page URL", "Resource URL",
];

export function changeoverExportRows(entries: ChangeoverEntry[], statusLabel: (status: ChangeoverStatus) => string): ExportCell[][] {
  return entries.map((entry) => [
    entry.make, entry.model, entry.modelYear, entry.segment, statusLabel(entry.status),
    entry.author || (entry.isOpen ? "OPEN" : ""), entry.notes, entry.publicUrl, entry.resourceUrl,
  ]);
}
