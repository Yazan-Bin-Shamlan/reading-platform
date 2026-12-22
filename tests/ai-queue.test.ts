import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { queued, sleep } from "@/lib/ai/queue";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

it("answers a reader at once while background work waits its turn", async () => {
  const log: string[] = [];
  const began = Date.now();
  const job = (name: string, ms: number) => async () => {
    log.push(`${name} ${Date.now() - began}`);
    await sleep(ms);
  };
  const background = { spacing: 4000, background: true };
  const all = [queued("m", background, job("page 1", 10_000)), queued("m", background, job("page 2", 1000)), queued("m", background, job("page 3", 1000))];
  await vi.advanceTimersByTimeAsync(9000);
  all.push(queued("m", { spacing: 4000, background: false }, job("asked", 6000)));
  await vi.advanceTimersByTimeAsync(30_000);
  await Promise.all(all);
  const at = Object.fromEntries(log.map((l) => [l.slice(0, l.lastIndexOf(" ")), Number(l.split(" ").at(-1))]));
  expect(at["page 1"]).toBe(0);
  expect(at.asked).toBe(9000);
  // Page 2 holds until the reader has their answer.
  expect(at["page 2"]).toBeGreaterThanOrEqual(15_000);
  expect(at["page 3"] - at["page 2"]).toBeGreaterThanOrEqual(4000);
});

it("carries on after a failed call", async () => {
  const failing = queued("n", { spacing: 0, background: true }, async () => Promise.reject(new Error("busy")));
  await expect(failing).rejects.toThrow("busy");
  await expect(queued("n", { spacing: 0, background: true }, async () => "ok")).resolves.toBe("ok");
});
