/** Return a readable Error message or the caller's context-specific fallback. */
export function getErrorMessage(reason: unknown, fallback: string): string {
  return reason instanceof Error ? reason.message : fallback;
}
