// Date/time inputs use the browser's local time, while stored timestamps may
// include a UTC offset. Preserve date-only values without shifting their day.
export function embargoInputParts(value: string): { date: string; time: string } {
  if (!value) return { date: "", time: "" };
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return { date: value, time: "" };
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return { date: "", time: "" };
  const local = new Date(parsed.getTime() - parsed.getTimezoneOffset() * 60_000).toISOString();
  return { date: local.slice(0, 10), time: local.slice(11, 16) };
}

export function embargoFromInput(date: string, time: string, original: string): string {
  const originalParts = embargoInputParts(original);
  if (date === originalParts.date && time === originalParts.time) return original;
  return date ? (time ? `${date}T${time}` : date) : "";
}
