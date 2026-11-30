export type ExportCell = string | number | boolean | null | undefined;

export interface ExportSheet {
  name: string;
  headers: string[];
  rows: ExportCell[][];
}

export function downloadCsv(filename: string, headers: string[], rows: ExportCell[][]) {
  const csv = [headers, ...rows]
    .map((row) => row.map(escapeCsvCell).join(","))
    .join("\r\n");
  const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" });
  triggerDownload(blob, filename);
}

export async function downloadExcel(filename: string, sheets: ExportSheet[]) {
  const XLSX = await import("xlsx");
  const workbook = XLSX.utils.book_new();
  for (const sheet of sheets) {
    const worksheet = XLSX.utils.aoa_to_sheet([sheet.headers, ...sheet.rows]);
    XLSX.utils.book_append_sheet(workbook, worksheet, safeSheetName(sheet.name));
  }
  XLSX.writeFile(workbook, filename);
}

export function localDateStamp(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function escapeCsvCell(value: ExportCell) {
  let text = value === null || value === undefined ? "" : String(value);
  const firstContentCharacter = text.trimStart()[0];
  if (typeof value === "string" && ["=", "+", "-", "@"].includes(firstContentCharacter ?? "")) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function safeSheetName(name: string) {
  const safeName = name.replace(/[\\/?*:[\]]/g, " ").trim().slice(0, 31);
  return safeName || "Data";
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
