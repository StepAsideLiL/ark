import { describe, expect, test } from "bun:test";

import { EventEmitter } from "../../src/core/events.ts";

interface TestEvents {
  change: { count: number };
  error: Error;
}

describe("EventEmitter", () => {
  test("subscribe and unsubscribe", () => {
    const emitter = new EventEmitter<TestEvents>();
    const seen: number[] = [];
    const unsubscribe = emitter.on("change", (event) => seen.push(event.count));

    expect(emitter.listenerCount("change")).toBe(1);
    emitter.emit("change", { count: 1 });
    unsubscribe();
    unsubscribe();
    emitter.emit("change", { count: 2 });

    expect(seen).toEqual([1]);
    expect(emitter.listenerCount("change")).toBe(0);
  });

  test("isolates listener errors and keeps notifying other listeners", () => {
    const errors: Array<{ error: unknown; event: string }> = [];
    const emitter = new EventEmitter<TestEvents>({
      onListenerError: (error, event) => errors.push({ error, event }),
    });
    const seen: number[] = [];
    const boom = new Error("boom");

    emitter.on("change", () => {
      throw boom;
    });
    emitter.on("change", (event) => seen.push(event.count));

    expect(() => emitter.emit("change", { count: 3 })).not.toThrow();
    expect(seen).toEqual([3]);
    expect(errors).toHaveLength(1);
    expect(errors[0]?.error).toBe(boom);
    expect(errors[0]?.event).toBe("change");
  });

  test("unsubscribing during emit does not affect the current snapshot", () => {
    const emitter = new EventEmitter<TestEvents>();
    const calls: string[] = [];
    const unsubscribers: Array<() => void> = [];
    emitter.on("change", () => {
      calls.push("first");
      unsubscribers[0]?.();
    });
    unsubscribers.push(emitter.on("change", () => calls.push("second")));

    emitter.emit("change", { count: 1 });
    expect(calls).toEqual(["first", "second"]);
    emitter.emit("change", { count: 2 });
    expect(calls).toEqual(["first", "second", "first"]);
  });
});
