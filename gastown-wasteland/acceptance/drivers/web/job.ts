import type { VerbContext, WebClickAction } from "@sageox/attest";

import { byText, fill, goto, jobId, origin, read, waitFor } from "./ui.js";

// A job's page (DetailView) and its Edit form (WantedForm).

const DIALOG = '[role="dialog"][aria-label="Edit item"]';
const DESCRIPTION_FIELD = `${DIALOG} textarea[placeholder="Details, context, acceptance criteria..."]`;

export const verbs = {
  /**
   * Edit, set the description (empty clears it), Update. Records the status
   * of the PATCH the click sent and whether it carried a description, and
   * waits until the form has closed, which the page does only on success.
   */
  async editDescription(ctx: VerbContext, body: { title: string; description: string }) {
    const id = jobId(body.title);
    await waitFor(ctx, { hydrated: "h2 ~ button" }, "Wait for the job's page");
    const edit = await byText(ctx, "h2 ~ button", "Edit", "the Edit button");
    const open: WebClickAction = { executor: "web", kind: "click", payload: { selector: edit, timeoutMs: null, label: "Press Edit" } };
    await ctx.dispatch(open);
    await waitFor(ctx, { hydrated: DESCRIPTION_FIELD }, "Wait for the edit form");
    await fill(ctx, DESCRIPTION_FIELD, body.description, body.description ? "Type the new description" : "Clear the description");
    const update = await byText(ctx, `${DIALOG} button`, "Update", "the Update button");
    const save: WebClickAction = {
      executor: "web",
      kind: "click",
      payload: {
        selector: update,
        timeoutMs: null,
        label: "Press Update",
        awaitResponse: { method: "PATCH", urlPath: `/api/wanted/${id}`, timeoutMs: 30_000, requestFields: ["description"] },
      },
    };
    const saved = await ctx.dispatch(save);
    const closed = await waitFor(ctx, { gone: DIALOG }, "Wait for the form to close", 10_000);
    const sent = saved.raw.response?.requestFields ?? {};
    return {
      status: saved.raw.response?.status ?? 0,
      closed,
      // What the request carried: the text, or "no description field" when the form left it out.
      sentDescription: "description" in sent ? String(sent.description) : "no description field",
    };
  },

  /** Loads the job's page afresh, as a reload or a later visit would. */
  async reopen(ctx: VerbContext, body: { title: string }) {
    await goto(ctx, `${origin(ctx)}/wanted/${jobId(body.title)}`, "Reload the job's page");
    const ready = await waitFor(ctx, { textContains: body.title, hydrated: "h2 ~ button" }, "Wait for the job", 30_000);
    return { reloaded: ready };
  },

  /** The description the job's page shows under its title; "" when it shows none. */
  async description(ctx: VerbContext, body: { title: string }) {
    return read<{ title: string; description: string }>(
      ctx,
      `(root) => {
        const heading = [...root.querySelectorAll("h2")].find((h) => h.innerText.trim() === ${JSON.stringify(body.title)});
        // DetailView renders the description, when there is one, right after the header that holds the title.
        const header = heading?.parentElement?.parentElement;
        const next = header?.nextElementSibling;
        const isDescription = !!next && /(^|\\s)_description_/.test(next.className);
        return { title: heading ? heading.innerText.trim() : "", description: isDescription ? next.innerText.trim() : "" };
      }`,
      {
        type: "object",
        properties: { title: { type: "string" }, description: { type: "string" } },
        required: ["title", "description"],
        additionalProperties: false,
      },
      "Read the job's description",
      'h2, [class^="_description_"]',
    );
  },
};

export const verbsMeta = {
  editDescription: { title: "Edit the description" },
  reopen: { title: "Reload the job's page" },
  description: { title: "Read the job's description" },
};
