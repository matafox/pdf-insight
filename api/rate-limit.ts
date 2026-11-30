const MAX_REQUESTS = 8;
const WINDOW_MS = 60_000;
const MAX_CLIENTS = 4_096;

export function createAnalysisRateLimiter() {
  const timestampsByClient = new Map<string, number[]>();
  let nextCleanup = 0;

  return (client: string, now = Date.now()): number => {
    const cutoff = now - WINDOW_MS;
    if (now >= nextCleanup) {
      for (const [id, timestamps] of timestampsByClient) {
        if (timestamps[timestamps.length - 1] <= cutoff) {
          timestampsByClient.delete(id);
        }
      }
      nextCleanup = now + WINDOW_MS;
    }

    const previous = timestampsByClient.get(client);
    const recent = previous?.filter((timestamp) => timestamp > cutoff) ?? [];
    if (recent.length >= MAX_REQUESTS) {
      return Math.ceil((recent[0] - cutoff) / 1_000);
    }
    if (!previous && timestampsByClient.size >= MAX_CLIENTS) {
      return Math.ceil((nextCleanup - now) / 1_000);
    }

    recent.push(now);
    timestampsByClient.set(client, recent);
    return 0;
  };
}
