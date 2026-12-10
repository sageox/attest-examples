import type { VerbContext } from "@sageox/attest";

import { fill, hold, read, settle, sleep, waitUntilHeld } from "./ui.js";

// Profile Search (/profile). A lookup goes to /api/profile?q= 300 ms after the
// last keystroke; the fixture answers it from its own profiles (gate.mjs).

const LOOKUP = "/api/profile";
const FIELD = 'input[placeholder="Search by handle or name..."]';
const DEBOUNCE_MS = 300;

interface Results {
  [key: string]: string;
  field: string;
  /** The handles listed, joined by ", "; "no one" when none. */
  listed: string;
}

function readResults(ctx: VerbContext, label: string): Promise<Results> {
  return read<Results>(
    ctx,
    `(root) => {
      const handles = [...root.querySelectorAll('a[href^="/profile/"]')]
        .map((a) => (a.querySelector("span")?.innerText || "").trim())
        .filter(Boolean);
      return { field: root.querySelector(${JSON.stringify(FIELD)})?.value ?? "(no search field)", listed: handles.length ? handles.join(", ") : "no one" };
    }`,
    {
      type: "object",
      properties: { field: { type: "string" }, listed: { type: "string" } },
      required: ["field", "listed"],
      additionalProperties: false,
    },
    label,
    `${FIELD}, a[href^="/profile/"]`,
  );
}

export const verbs = {
  /** Types `query`. With `held`, the lookup it sends gets its answer only on a later release. */
  async lookUp(ctx: VerbContext, body: { query: string; held: boolean }) {
    if (body.held) await hold(ctx, LOOKUP, { q: body.query });
    await fill(ctx, FIELD, body.query, `Type "${body.query}"`);
    if (!body.held) return { query: body.query, held: false };
    const held = await waitUntilHeld(ctx, LOOKUP);
    return { query: body.query, held: held.heldAt !== null };
  },

  /** Empties the field, then waits well past the 300 ms debounce, so the page has acted on the empty query. */
  async clear(ctx: VerbContext) {
    await fill(ctx, FIELD, "", "Clear the search");
    await sleep(DEBOUNCE_MS * 4);
    return { cleared: true, waitedMs: DEBOUNCE_MS * 4 };
  },

  /** The field and the profiles listed, once every lookup answer has been on screen for a second. */
  async results(ctx: VerbContext) {
    const { value, settled } = await settle(ctx, LOOKUP, () => readResults(ctx, "Read the profile search"));
    return { ...value, settled };
  },
};

export const verbsMeta = {
  lookUp: { title: "Look up a profile" },
  clear: { title: "Clear the profile search" },
  results: { title: "Read the profile search" },
};
