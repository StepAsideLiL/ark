import type { Unsubscribe } from "./types.ts";

/** Listener invoked for a typed event. */
export type EventListener<Payload> = (payload: Payload) => void;

/** Handler invoked when a listener throws during event delivery. */
export type ListenerErrorHandler = (error: unknown, event: string) => void;

/**
 * Minimal typed event emitter with listener isolation.
 *
 * A throwing listener never prevents other listeners from receiving an event.
 */
export class EventEmitter<Events extends object> {
  private readonly listeners = new Map<keyof Events, Set<EventListener<never>>>();
  private readonly onListenerError?: ListenerErrorHandler;

  constructor(options: { onListenerError?: ListenerErrorHandler } = {}) {
    this.onListenerError = options.onListenerError;
  }

  /**
   * Subscribe to an event.
   *
   * @returns An unsubscribe function that is safe to call more than once.
   */
  on<K extends keyof Events>(event: K, listener: EventListener<Events[K]>): Unsubscribe {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(listener as EventListener<never>);

    return () => {
      this.off(event, listener);
    };
  }

  /** Remove a previously registered listener. */
  off<K extends keyof Events>(event: K, listener: EventListener<Events[K]>): void {
    const set = this.listeners.get(event);
    if (!set) {
      return;
    }
    set.delete(listener as EventListener<never>);
    if (set.size === 0) {
      this.listeners.delete(event);
    }
  }

  /**
   * Deliver an event to a snapshot of the current listeners.
   *
   * Listener errors are isolated so every listener is invoked even if one
   * throws.
   */
  emit<K extends keyof Events>(event: K, payload: Events[K]): void {
    const set = this.listeners.get(event);
    if (!set || set.size === 0) {
      return;
    }

    const snapshot = Array.from(set);
    for (const listener of snapshot) {
      try {
        (listener as EventListener<Events[K]>)(payload);
      } catch (error) {
        this.onListenerError?.(error, String(event));
      }
    }
  }

  /** Remove all listeners for all events. */
  clear(): void {
    this.listeners.clear();
  }

  /** Number of listeners currently registered for an event. */
  listenerCount<K extends keyof Events>(event: K): number {
    return this.listeners.get(event)?.size ?? 0;
  }
}
