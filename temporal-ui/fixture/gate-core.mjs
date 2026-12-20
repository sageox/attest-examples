// The gate's bookkeeping, apart from any socket so it can be unit tested.

/**
 * Every request the browser sends to the Web UI's own API (/api/...), and when
 * its answer was received and handed to the browser. A step waits on this
 * log, not on a timer, to know the screen reflects every answer.
 */
export class ExchangeLog {
  constructor(now = () => Date.now(), limit = 5_000) {
    this.now = now;
    this.limit = limit;
    this.nextId = 1;
    this.entries = [];
  }

  /** Starts an entry for a request; returns it so the caller can mark its answer. */
  open(method, path) {
    const entry = { id: this.nextId++, method, path, status: null, receivedAt: this.now(), consumedAt: null };
    this.entries.push(entry);
    // A long session must not grow the log without bound; the oldest go first.
    if (this.entries.length > this.limit) this.entries.splice(0, this.entries.length - this.limit);
    return entry;
  }

  answered(entry, status) {
    entry.status = status;
  }

  consumed(entry) {
    entry.consumedAt = this.now();
  }

  /** Entries whose path starts with `prefix`, newer than the entry `since`. */
  list(prefix = "", since = 0) {
    return this.entries.filter((e) => e.id > since && e.path.startsWith(prefix)).map((e) => ({ ...e }));
  }
}

const NAMESPACE = /^[a-z][a-z0-9-]{0,40}$/;

/** A namespace name from a request, or an error: it becomes part of a path and a Temporal call. */
export function namespaceParam(value) {
  if (typeof value !== "string" || !NAMESPACE.test(value)) throw new Error(`not a namespace: ${value}`);
  return value;
}
