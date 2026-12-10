# AGENTS.md

**This directory holds six plain-language `@bug` browser scenarios of Wasteland's web UI, each with a `@control` beside it, run against Wasteland's own e2e servers built from a pinned commit.** Read [README.md](README.md) first, then [BUGS.md](BUGS.md).

## Rules

- **Never modify Wasteland to make a scenario pass.** The fixture builds `gastownhall/wasteland` unmodified; a candidate fix is tested with `WASTELAND_SRC=<checkout>`, never by editing the cached build.
- **A `@bug` scenario counts only beside a passing `@control`.** A control that fails makes its bug scenario inconclusive. So does a failure in any step before the final check: a timeout during setup is not a reproduction.
- **Check what the user sees, after the page has acted on every answer.** A final check that something is absent runs only once the gate reports every answer delivered, a second has passed, and the screen reads the same twice (`settle` in `acceptance/drivers/web/ui.ts`).
- **Hold real answers, never invent them.** The gate forwards Wasteland's real response unchanged and only delays it. The one exception is the profile lookup, which the fixture answers itself (see README).
- **Say only what a run showed,** with the run ID and the Wasteland revision. A reading of Wasteland's source is a question to test, not a result.
- **Synthetic data only.** Alice, Bob and Charlie are the hosted test server's invented actors.

## Adding a scenario

1. Write the user's intent in `acceptance/features/`, with a `@control` that differs from the `@bug` scenario in one thing. The two share a tag; an existing control can serve if it carries the new tag too.
2. Reuse an existing step phrase before writing a new business action or verification.
3. Add the verb to `acceptance/drivers/web/<area>.ts`; shared helpers live in `ui.ts`. When a step has checks, Attest lets them alone decide, even if the call threw, so a check like `.data.x != ""` passes on a failed call. Add `.status == "completed"` to any step whose checks could hold on missing data.
4. Prove it: `npm run check`, then `npm run up` and `npm test -- --tag @<pair>` twice. Name the run IDs.
