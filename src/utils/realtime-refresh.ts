// Batch bursts of database events and avoid overlapping refreshes. Events that
// arrive during a refresh still schedule one follow-up so the latest data wins.
export function createRealtimeRefresh(refresh: () => Promise<void>, delayMs = 300) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let running = false;
  let pending = false;
  let stopped = false;

  function run() {
    timer = null;
    if (stopped || running || !pending) return;
    pending = false;
    running = true;
    void Promise.resolve().then(refresh).catch(() => {
      // Stores expose their own loading errors to the interface.
    }).finally(() => {
      running = false;
      if (!stopped && pending && !timer) timer = setTimeout(run, delayMs);
    });
  }

  return {
    schedule() {
      if (stopped) return;
      pending = true;
      if (timer) clearTimeout(timer);
      timer = setTimeout(run, delayMs);
    },
    cancel() {
      stopped = true;
      pending = false;
      if (timer) clearTimeout(timer);
      timer = null;
    },
  };
}
