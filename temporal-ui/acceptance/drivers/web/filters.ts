import type { VerbContext } from "@sageox/attest";

import { byText, click, fill, goto, here, read, ready, settle, sleep, waitFor, waitForPath } from "./ui.js";

// Narrowing the workflows list without the status counts (list.ts owns
// those): a filter on one field, the quick views above the table, the views
// Riley saves, and the address that holds all of it, so a narrowing survives
// Back, a reload, and a link sent to a teammate.

const ROWS = '[data-testid="workflows-summary-configurable-table-row"]';
const BAR = '[data-testid="saved-views-bar"]';
const SAVED_VIEWS_MENU = "#workflow-saved-views-menu";
const SAVE_DIALOG_NAME = '[data-testid="workflow-save-view-modal-input"]';
// The bar's shortcut to the saved view picked last; it shows as picked while
// that view is the list's narrowing.
const LAST_SAVED_VIEW = '[data-testid="last-viewed-saved-view"]';

/**
 * The text-field operators a step can pick in a filter chip's editor, by the
 * label on its toggle, with the clause each writes into the list's address.
 */
const OPERATORS: Record<string, (field: string, value: string) => string> = {
  "Equal to": (field, value) => `\`${field}\`="${value}"`,
  "Starts with": (field, value) => `\`${field}\` STARTS_WITH "${value}"`,
};

/** The fields a step can filter on, by their entry in the Add Filter menu. */
const FIELDS: Record<string, string> = {
  WorkflowId: "WorkflowId Keyword",
  WorkflowType: "WorkflowType Keyword",
};

interface QuickView {
  [key: string]: string | boolean;
  /** The view's data-testid: `running`, `child-workflows`. */
  id: string;
  /** Its name as a person reads it: "Running", "Parent". */
  name: string;
  active: boolean;
}

/** The quick views above the table, each with the name it shows and whether it is picked. */
async function quickViews(ctx: VerbContext): Promise<QuickView[]> {
  const out = await read<{ views: QuickView[] }>(
    ctx,
    `(root) => {
      const text = (el) => (el?.textContent || "").replace(/\\s+/g, " ").trim();
      const links = root.querySelectorAll(${JSON.stringify(`${BAR} a[data-testid]:not(${LAST_SAVED_VIEW})`)});
      // The first span is the name; a count after it ("Failures 0") is not.
      return { views: [...links].map((a) => ({
        id: a.getAttribute("data-testid"),
        name: text(a.querySelector("span")),
        active: a.getAttribute("data-active") === "true",
      })) };
    }`,
    {
      type: "object",
      properties: {
        views: {
          type: "array",
          items: {
            type: "object",
            properties: { id: { type: "string" }, name: { type: "string" }, active: { type: "boolean" } },
            required: ["id", "name", "active"],
            additionalProperties: false,
          },
        },
      },
      required: ["views"],
      additionalProperties: false,
    },
    "Read the quick views",
    BAR,
  );
  return out.views;
}

/** The saved view the bar shows as Riley's, and whether it is the list's narrowing now. */
function savedViewShown(ctx: VerbContext, label: string) {
  return read<{ name: string; picked: boolean }>(
    ctx,
    `(root) => {
      const text = (el) => (el?.textContent || "").replace(/\\s+/g, " ").trim();
      const view = root.querySelector(${JSON.stringify(LAST_SAVED_VIEW)});
      return { name: text(view?.querySelector("span")), picked: view?.getAttribute("data-active") === "true" };
    }`,
    {
      type: "object",
      properties: { name: { type: "string" }, picked: { type: "boolean" } },
      required: ["name", "picked"],
      additionalProperties: false,
    },
    label,
    `${LAST_SAVED_VIEW}, [data-testid="saved-views-button"]`,
  );
}

function address(ctx: VerbContext): Promise<{ href: string }> {
  return read<{ href: string }>(
    ctx,
    "() => ({ href: location.href })",
    { type: "object", properties: { href: { type: "string" } }, required: ["href"], additionalProperties: false },
    "Read the current address",
  );
}

export const verbs = {
  /**
   * Narrows the list to workflows whose `field` matches `value`, through Add
   * Filter as a person does: pick the field, pick the operator when it is not
   * the default "Equal to", type the value, Apply.
   */
  async addFilter(ctx: VerbContext, body: { field: string; value: string; operator?: string }) {
    const entry = FIELDS[body.field];
    if (!entry) throw new Error(`no filter for "${body.field}"; known: ${Object.keys(FIELDS).join(", ")}`);
    const operator = body.operator ?? "Equal to";
    const clauseFor = OPERATORS[operator];
    if (!clauseFor) throw new Error(`no operator "${operator}"; known: ${Object.keys(OPERATORS).join(", ")}`);
    await click(ctx, '[data-testid="add-filter-button"]', "Click Add Filter");
    const item = await byText(ctx, '#workflow-search-attribute-menu [role="menuitem"]', entry, `the ${body.field} field`);
    await click(ctx, item, `Pick ${body.field}`);
    // Picking adds a chip with an empty value and opens its editor. The chip's
    // test id carries its position among the filters already set.
    const input = `[data-testid^="dropdown-filter-chip-${body.field}-"][data-testid$="-text"]`;
    await ready(ctx, input, `Wait for the ${body.field} value box`);
    if (operator !== "Equal to") {
      // The editor's operators are toggle buttons; "Equal to" starts pressed.
      const toggle = await byText(ctx, "button[aria-pressed]", operator, `the ${operator} operator`);
      await click(ctx, toggle, `Pick ${operator}`);
    }
    await fill(ctx, input, body.value, `Type ${body.value}`);
    // Enter in the value box applies too; the driver clicks Apply because that is what a person sees.
    await click(ctx, '[data-testid="apply-filter-button"]', "Click Apply");
    // The address takes the filter 300 ms after Apply, and the list reloads from it.
    const moved = await waitForPath(
      ctx,
      `/namespaces/[^/]+/workflows\\?(.*&)?query=[^&]*${body.field}`,
      "Wait for the address to take the filter",
    );
    const at = await here(ctx);
    const clause = clauseFor(body.field, body.value);
    return { filtered: moved.satisfied && at.query.includes(clause), query: at.query };
  },

  /**
   * Picks a quick view above the table by the name it shows ("Parent",
   * "Failures"), then waits until the list has every answer for it.
   */
  async pickView(ctx: VerbContext, body: { name: string }) {
    await ready(ctx, BAR, "Wait for the quick views");
    const views = await quickViews(ctx);
    const view = views.find((v) => v.name === body.name);
    if (!view) throw new Error(`no quick view "${body.name}"; the bar shows ${views.map((v) => `"${v.name}"`).join(", ")}`);
    const selector = `${BAR} [data-testid="${view.id}"]`;
    // Clicking a view that is already picked takes it off again, so a person leaves it be.
    if (!view.active) await click(ctx, selector, `Click ${body.name}`);
    const picked = await waitFor(ctx, { selector: `${selector}[data-active="true"]` }, `Wait for ${body.name} to show as picked`);
    const { value, settled } = await settle(ctx, () => here(ctx));
    return { picked, settled, query: value.query };
  },

  /**
   * Saves the list's current narrowing as a view named `name`, with Save as
   * New. The UI offers Save as New only while the narrowing is not already a
   * view: one that equals a quick view, such as Running, is that view.
   */
  async saveView(ctx: VerbContext, body: { name: string }) {
    const create = '[data-testid="create-view-button"]';
    if (!(await waitFor(ctx, { selector: create }, "Wait for Save as New", 5_000))) {
      const at = await here(ctx);
      throw new Error(`the list offers no Save as New for its narrowing (${at.query || "none"}): it is already a view`);
    }
    await click(ctx, create, "Click Save as New");
    await ready(ctx, SAVE_DIALOG_NAME, "Wait for the Save as New View dialog");
    await fill(ctx, SAVE_DIALOG_NAME, body.name, `Name the view ${body.name}`);
    await click(ctx, '#workflow-save-view-modal [data-testid="confirm-modal-button"]', "Click Save");
    await waitFor(ctx, { gone: SAVE_DIALOG_NAME }, "Wait for the dialog to close");
    const shown = await savedViewShown(ctx, "Read the saved view the bar shows");
    return { saved: shown.name === body.name && shown.picked, shown: shown.name };
  },

  /** Picks a view Riley saved, by its name, from the Saved Views menu. */
  async pickSavedView(ctx: VerbContext, body: { name: string }) {
    await click(ctx, '[data-testid="saved-views-button"]', "Open Saved Views");
    await ready(ctx, SAVED_VIEWS_MENU, "Wait for the Saved Views menu");
    const item = await byText(ctx, `${SAVED_VIEWS_MENU} [role="menuitem"]`, body.name, `the saved view ${body.name}`);
    await click(ctx, item, `Pick ${body.name}`);
    await waitFor(ctx, { selector: `${LAST_SAVED_VIEW}[data-active="true"]` }, `Wait for ${body.name} to show as picked`);
    const shown = await savedViewShown(ctx, "Read the saved view the bar shows");
    const { value, settled } = await settle(ctx, () => here(ctx));
    return { picked: shown.name === body.name && shown.picked, settled, query: value.query };
  },

  /**
   * Opens the list's current address in a fresh page, as a teammate given
   * the link would: a new document, and none of Riley's browser storage
   * (saved views, last namespace), so only the address can carry the narrowing.
   */
  async openAddressAfresh(ctx: VerbContext) {
    const before = await read<{ href: string; query: string }>(
      ctx,
      `() => {
        const at = { href: location.href, query: new URLSearchParams(location.search).get("query") ?? "" };
        localStorage.clear();
        sessionStorage.clear();
        return at;
      }`,
      {
        type: "object",
        properties: { href: { type: "string" }, query: { type: "string" } },
        required: ["href", "query"],
        additionalProperties: false,
      },
      "Copy the list's address",
    );
    await goto(ctx, before.href, "Open the address in a fresh page");
    await ready(ctx, ROWS, "Wait for the list's rows");
    const at = await here(ctx);
    return { sameAddress: at.query === before.query, query: at.query };
  },

  /**
   * Goes back one step in the browser's history. Attest 0.5.2's browser
   * actions include no Back, and its key press refuses modifiers (Alt+Left),
   * so this asks the page's history to go back: the same session-history step
   * the toolbar's Back button takes, raising the same popstate the UI handles.
   */
  async back(ctx: VerbContext) {
    const before = await address(ctx);
    await read(
      ctx,
      "() => { history.back(); return { asked: true }; }",
      { type: "object", properties: { asked: { type: "boolean" } }, required: ["asked"], additionalProperties: false },
      "Go back in the browser",
    );
    const deadline = Date.now() + 15_000;
    let after = before;
    while (after.href === before.href && Date.now() < deadline) {
      await sleep(250);
      after = await address(ctx);
    }
    const at = await here(ctx);
    return { wentBack: after.href !== before.href, query: at.query };
  },
};

export const verbsMeta = {
  addFilter: { title: "Filter the list on one field" },
  pickView: { title: "Pick a quick view" },
  saveView: { title: "Save the narrowing as a view" },
  pickSavedView: { title: "Pick a saved view" },
  openAddressAfresh: { title: "Open the list's address afresh" },
  back: { title: "Go back in the browser" },
};
