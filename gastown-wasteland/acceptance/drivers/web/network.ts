import type { VerbContext } from "@sageox/attest";

import { release } from "./ui.js";

// The held answer, let go. The gate forwards the real answer, unchanged, and
// reports when the browser took it.

const PATHS: Record<string, string> = { "the board": "/api/wanted", "the profile search": "/api/profile" };

export const verbs = {
  async deliver(ctx: VerbContext, body: { to: string }) {
    const path = PATHS[body.to];
    if (!path) throw new Error(`no held answer is known for "${body.to}"`);
    const exchange = await release(ctx, path);
    return {
      delivered: exchange.consumedAt !== null,
      status: exchange.status ?? 0,
      heldForMs: (exchange.releasedAt ?? 0) - (exchange.heldAt ?? 0),
    };
  },
};

export const verbsMeta = {
  deliver: { title: "Let the held answer through" },
};
