import type { VerbContext } from "@sageox/attest";

import { control, goto, jobId, origin, waitFor, waitForPath } from "./ui.js";

// The fixture Givens. Every scenario starts from a new hosted API with an
// empty DoltHub double (fixture/gate.mjs), seeds only what it names, and signs
// in as one of the hosted test server's actors.

interface JobSeed {
  title: string;
  status: string;
  description: string;
  /** false: posted but not merged, so only on Alice's fork branch, with an open pull request. Absent: merged. */
  merged?: boolean;
}

const PROFILES: Record<string, string> = { alice: "Alice", bob: "Bob", charlie: "Charlie" };

export const verbs = {
  /**
   * A fresh Wasteland holding exactly these jobs, posted by Alice, in the
   * order given: the first gets priority 1, the next 2, so the board, which
   * sorts by priority, lists them in that order. Claimed jobs are Charlie's.
   * A job with `merged: false` is on Alice's fork branch only (fixture/gate-core.mjs).
   */
  async prepare(ctx: VerbContext, body: { jobs: JobSeed[]; profiles: string[] }) {
    const health = await control<{ revision: string }>(ctx, "GET", "/__attest/health");
    await control(ctx, "POST", "/__attest/reset", {});
    const jobs = body.jobs.map((job, index) => ({
      id: jobId(job.title),
      title: job.title,
      description: job.description,
      status: job.status,
      priority: index + 1,
      postedBy: "alice",
      claimedBy: job.status === "open" ? null : "charlie",
      merged: job.merged !== false,
    }));
    const profiles = body.profiles.map((handle) => ({ handle, display_name: PROFILES[handle] ?? handle }));
    const seeded = await control<{ jobs: string[]; profiles: string[] }>(ctx, "POST", "/__attest/seed", {
      jobs,
      profiles,
    });
    return { revision: health.revision, jobs: seeded.jobs, profiles: seeded.profiles };
  },

  /**
   * Signs in as an actor of Wasteland's hosted test server, which mints the
   * same session cookies its own Playwright suite injects, and lands on
   * `page`: a path, or "job" for the page of the job titled `job`. Done when
   * `shows` is visible (the page has its data) and React has bound `interactive`.
   */
  async signIn(ctx: VerbContext, body: { as: string; page: string; job?: string; shows: string; interactive: string }) {
    const next = body.page === "job" ? `/wanted/${jobId(body.job ?? "")}` : body.page;
    await goto(ctx, `${origin(ctx)}/__attest/sign-in?as=${encodeURIComponent(body.as)}&next=${encodeURIComponent(next)}`, "Sign in");
    const landed = await waitForPath(ctx, `${next.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "Wait to land on the page", 20_000);
    const ready = await waitFor(
      ctx,
      { selector: body.shows, hydrated: body.interactive },
      "Wait for the page to show its data",
      30_000,
    );
    return { signedIn: landed.satisfied, path: new URL(landed.url).pathname, ready };
  },
};

export const verbsMeta = {
  prepare: { title: "Start from a fresh Wasteland" },
  signIn: { title: "Sign in" },
};
