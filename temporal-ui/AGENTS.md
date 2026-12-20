# AGENTS.md

**This directory holds plain-language browser scenarios of the Temporal Web UI, each stating what an on-call engineer comes to do and what they see when it works, run against Temporal's own pinned images.** Read [README.md](README.md) first.

## Rules

- **Never modify Temporal to make a scenario pass.** The fixture runs `temporalio/ui` and `temporalio/temporal` unmodified, at the versions `TEMPORAL_UI_VERSION` and `TEMPORAL_VERSION` name. No UI settings that change behavior, no patched images.
- **One namespace per scenario.** Each Given creates its own and seeds only what it names, so scenarios may run side by side.
- **Seeded workflows are real.** The fixture's worker runs them on Temporal's TypeScript SDK; nothing is stubbed.
- **Check what the user sees, once the page has settled:** every API answer delivered, a quiet second, the same reading twice (`settle` in `ui.ts`).
- **A product bug is a finding, not a skip.** Tag it `@finding`, with a comment naming the behavior, version and run ID. Never `@pending` a red scenario to hide it.
- **Say only what a run showed,** with its run ID and versions. Reading the UI's source raises questions; runs answer them.
- **Synthetic data only.** Riley, the store and its orders are invented.

## Writing a scenario

- **Gherkin states the goal and the outcome**, in Riley's words. No selectors, test IDs, URLs or API names.
- **Reuse a step phrase before writing a new one.** A new phrase names its own surface's noun ("terminates it", "picks the quick view"), never a generic "{thing}". Attest fails the compile on an ambiguous step.
- **Captures are strings.** A verb returns a compared value as a string (`"13"`, not `13`), so `.data.total == $COUNT` can hold.
- **When a step has checks, they alone decide**, even if the call threw. Add `.status == "completed"` to any step whose checks could pass on missing data.

## Writing a driver

- **Find controls the way the UI marks them:** `data-testid` first, then role or label, then the text a person reads (`byText`). The Web UI is Svelte: never pass `hydrated` to `waitFor`; that probe looks for React props.
- **Real input only.** Clicks, keys and typing go through `click`, `fill` and `press` in `ui.ts`, so a disabled or covered control refuses them as it would refuse a person.
- **A driver verb is one task a person thinks of** ("terminate it with a reason"), not one click.
- **Shared helpers live in `ui.ts`.** A helper only one area needs stays in that area's module.

## Module ownership

| Module | Owns |
|---|---|
| `fixture.ts` | The Givens: a namespace, its datasets |
| `ui.ts` | Browser primitives, the fixture's control routes, `settle` |
| `list.ts` | The list's counts and rows; showing one status |
| `page.ts` | Opening a workflow from the list; its heading and status; what Temporal records |
| `filters.ts` | Column filters, quick views, saved views, the list's address |
| `details.ts` | A workflow's failure, pending activities, children, run chain, times |
| `actions.ts` | Terminate, cancel, reset, signal, Update, batch actions, the Start Workflow form |
| `schedules.ts` | A schedule's page: Trigger, Pause, Recent Runs, its note |

## Proving a scenario

1. `npm run check`: type check, `attest compile --strict`, unit tests.
2. `npm run up` once, then `npm test -- --tag @<tag>` twice. Both green; name the run IDs.
3. A new check must have been seen to fail: change its expected value once, watch the run go red at that check, and restore it.
