# AGENTS.md

**This directory turns Dokploy workflows into plain-language BDD scenarios that run against disposable, version-pinned Dokploy instances.** Read [README.md](README.md) first.

## Adding a scenario

1. Pick a `@pending` scenario in `e2e/acceptance/features/<area>/*.intents.feature`, or write a new intent in the user's words.
2. Move it into an executable `.feature` file in the same area and drop `@pending`.
3. Reuse an existing step phrase before writing a new business action or verification.
4. Add the verb to `e2e/acceptance/drivers/web/<area>.ts`; shared helpers live in `ui.ts`.
5. Prove it: `pnpm run check`, then a real run (`pnpm run up`, `pnpm run test`). Name the run ID when you report it.

## Rules

- Check the outcome a user would check (the probe app, a reload, a redeploy), never a toast alone.
- Never modify Dokploy to make a scenario pass. Report a failing scenario with the Dokploy version it ran on.
- Say only what a run showed. A reading of Dokploy's source is a question to test, not a result.
- Synthetic data only: invented personas, generated credentials, nothing committed from `.dokploy/`.
- `e2e/` follows Dokploy's conventions (Biome tabs and double quotes, comment only the non-obvious why) and stays liftable on its own: nothing in it may depend on files outside it.
- Never read or print `e2e/.dokploy/*/owner.json` or `member.json`: they hold credentials.

## Running

The [`dokploy-bdd-run`](.claude/skills/dokploy-bdd-run/SKILL.md) skill runs the suite and reports verdicts and run IDs. It suits a small, cheap model; writing scenarios and drivers, and working out why one failed, need a stronger one.
