export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const queues = new Map<string, { chain: Promise<unknown>; lastStart: number; asked: number }>();

/**
 * Background calls run one at a time per model and server instance, `spacing`
 * apart, for per-minute limits (which Google counts per model). What a reader
 * asked for starts at once: they're waiting, and a page being marked can take
 * 10 seconds. It still counts for the spacing, and background work holds until
 * it's answered.
 */
export async function queued<T>(model: string, { spacing, background }: { spacing: number; background: boolean }, fn: () => Promise<T>): Promise<T> {
  const q = queues.get(model) ?? { chain: Promise.resolve(), lastStart: 0, asked: 0 };
  queues.set(model, q);
  if (!background) {
    q.asked++;
    q.lastStart = Date.now();
    try {
      return await fn();
    } finally {
      q.asked--;
    }
  }
  const run = q.chain.then(async () => {
    for (;;) {
      const wait = q.lastStart + spacing - Date.now();
      if (wait <= 0 && !q.asked) break;
      await sleep(Math.max(wait, 100));
    }
    q.lastStart = Date.now();
    return fn();
  });
  q.chain = run.catch(() => {});
  return run;
}
