// The gate's logic, free of sockets so the unit tests can drive it.
//
// The gate (gate.mjs) stands between the session browser and Wasteland's own
// e2e servers. It forwards every request unchanged. On request it holds one
// real response back until a scenario releases it, so a scenario can make an
// earlier response arrive last. It records when each response was received,
// held, released and handed to the browser.

/** The upstream the hosted e2e API serves; the browser keeps it as `wl_active`. */
export const UPSTREAM = "e2e/wl-commons";

/** The forks the hosted e2e API creates on reset, one per actor. */
export const ACTORS = ["alice", "bob", "charlie"];

const MAX_EXCHANGES = 500;

function sql(value) {
  return value === null || value === undefined ? "NULL" : `'${String(value).replaceAll("'", "''")}'`;
}

/** One `wanted` row, written to the upstream and to every fork, as Wasteland's own e2e helpers do. */
export function jobInsert(job) {
  if (!/^w-[a-z0-9-]+$/.test(job.id ?? "")) throw new Error(`job id must look like w-name, got "${job.id}"`);
  if (!job.title) throw new Error(`job ${job.id} needs a title`);
  const status = job.status ?? "open";
  const claimedBy = status === "open" ? null : (job.claimedBy ?? "charlie");
  return (
    "INSERT INTO wanted (id, title, description, priority, posted_by, claimed_by, status, effort_level, created_at, updated_at) VALUES (" +
    [
      sql(job.id),
      sql(job.title),
      sql(job.description ?? ""),
      Number.isInteger(job.priority) ? job.priority : 2,
      sql(job.postedBy ?? "alice"),
      sql(claimedBy),
      sql(status),
      sql("medium"),
      "NOW()",
      "NOW()",
    ].join(", ") +
    ")"
  );
}

/** The fork branch Wasteland's PR mode writes a rig's change to (commons.BranchName). */
export function branchName(rig, id) {
  return `wl/${rig}/${id}`;
}

/**
 * The body of the hosted e2e API's `POST /__test/seed` for these jobs.
 *
 * A job is merged unless it says `merged: false`: its row goes on main, in the
 * upstream and in every fork. An unmerged job is what a post leaves in PR
 * mode: the row only on the poster's fork branch `wl/<rig>/<id>`, and an open
 * pull request from that branch to the upstream, titled as Wasteland titles it.
 */
export function seedRequest(jobs) {
  const merged = jobs.filter((job) => job.merged !== false);
  const unmerged = jobs.filter((job) => job.merged === false);
  const mainSql = merged.map(jobInsert);
  const [owner, db] = UPSTREAM.split("/");
  const poster = (job) => job.postedBy ?? "alice";
  for (const job of unmerged) {
    if (!ACTORS.includes(poster(job))) throw new Error(`unmerged job ${job.id} needs a poster with a fork, got "${poster(job)}"`);
  }
  const repositories = [owner, ...ACTORS].map((repoOwner) => {
    const branches = unmerged
      .filter((job) => poster(job) === repoOwner)
      .map((job) => ({ name: branchName(repoOwner, job.id), sql: [jobInsert(job)] }));
    return {
      owner: repoOwner,
      db,
      ...(mainSql.length > 0 ? { main_sql: mainSql } : {}),
      ...(branches.length > 0 ? { branches } : {}),
    };
  });
  const prs = unmerged.map((job) => ({
    upstream_owner: owner,
    upstream_db: db,
    from_owner: poster(job),
    from_branch: branchName(poster(job), job.id),
    author: poster(job),
    title: `[wl] ${job.title}`,
  }));
  return { repositories, ...(prs.length > 0 ? { prs } : {}) };
}

/**
 * The profile lookup, answered from the fixture's own profiles. The hosted e2e
 * API would send it to the real hop/the-pile on DoltHub; the shape is the one
 * Wasteland's `/api/profile?q=` returns.
 */
export function searchProfiles(profiles, query) {
  const q = query.trim().toLowerCase();
  if (q === "") return [];
  return profiles
    .filter((p) => p.handle.toLowerCase().includes(q) || (p.display_name ?? "").toLowerCase().includes(q))
    .map((p) => ({ handle: p.handle, display_name: p.display_name ?? "" }));
}

/** Whether a hold rule `{ method, path, query }` takes this request. Every query key named must match exactly. */
export function ruleMatches(rule, method, url) {
  if (rule.method !== method || rule.path !== url.pathname) return false;
  return Object.entries(rule.query ?? {}).every(([key, value]) => url.searchParams.get(key) === value);
}

/**
 * Exchanges, hold rules and seeded profiles. `now()` is injected so tests can
 * pin the clock; the gate passes Date.now.
 */
export class GateState {
  constructor(now = Date.now) {
    this.now = now;
    this.reset();
  }

  reset() {
    // Anything still held is let go, so no browser request outlives a reset.
    for (const exchange of this.exchanges ?? []) exchange.release?.();
    this.exchanges = [];
    this.rules = [];
    this.profiles = [];
    this.nextExchange = 1;
    this.nextRule = 1;
  }

  /** Arms a one-shot rule: the next request it matches is held. */
  arm({ method = "GET", path, query = {} }) {
    if (typeof path !== "string" || !path.startsWith("/api/")) throw new Error("a hold needs an /api/ path");
    const rule = { id: `hold-${this.nextRule++}`, method, path, query, exchange: null };
    this.rules.push(rule);
    return rule;
  }

  /** Records a request; returns the exchange and, when a rule takes it, that rule. */
  receive(method, url) {
    const exchange = {
      id: this.nextExchange++,
      method,
      path: url.pathname,
      query: Object.fromEntries(url.searchParams),
      status: null,
      hold: null,
      receivedAt: this.now(),
      heldAt: null,
      releasedAt: null,
      consumedAt: null,
      release: null,
    };
    const rule = this.rules.find((r) => r.exchange === null && ruleMatches(r, method, url));
    if (rule) {
      rule.exchange = exchange;
      exchange.hold = rule.id;
    }
    this.exchanges.push(exchange);
    if (this.exchanges.length > MAX_EXCHANGES) this.exchanges.shift();
    return { exchange, rule };
  }

  rule(id) {
    return this.rules.find((r) => r.id === id) ?? null;
  }

  /** What the control API reports: plain data, no functions. */
  view(exchange) {
    if (!exchange) return null;
    const { release: _release, onConsumed: _onConsumed, ...plain } = exchange;
    return plain;
  }

  list({ path, since = 0 } = {}) {
    return this.exchanges
      .filter((e) => e.id > since && (path === undefined || e.path === path))
      .map((e) => this.view(e));
  }
}
