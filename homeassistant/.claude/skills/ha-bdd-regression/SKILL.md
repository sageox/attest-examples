---
name: ha-bdd-regression
description: Turn a fixed Home Assistant issue into a scenario replayed on the release that had it and the release that fixed it. Use for "replay frontend#<n>" or "add a regression test for <HA issue>".
---

# Replay a Home Assistant regression

**A regression scenario fails on the release that shipped the bug and passes
on the release that fixed it.** That pair is the point; one green run is not.

## 1. Pin the facts

| Fact | Where to verify |
|---|---|
| Issue and fixing PR | The issue's closing PR; read-only `gh issue view` / `gh pr view` |
| Broken Core release | The issue's reported version, or the release that first shipped the change |
| Fixed Core release | The release notes that list the PR |

- A frontend fix ships in the **Core** release that bumps the frontend build. `HA_VERSION` is always a Core release.
- Every version in the comment comes from the public issue, its fixing PR or the release notes. Never guess a version; leave out what you could not verify.

## 2. Write it as the user experienced it

Follow **ha-bdd-author** for the Gherkin, steps and verbs. Then add:

```gherkin
  # Replays home-assistant/frontend#52987: <one line of what broke>.
  # Broken in Core 2026.7.0; fixed in 2026.7.2 (frontend PR #53003).
  @regression @frontend-52987
  Scenario: An owner saves a pasted YAML automation that already names itself
```

- Tag `@regression @<repo>-<issue>`: `frontend` or `core`.
- A fix often removes a step entirely (the dialog no longer appears). The verb reports which path happened; the verification judges the outcome.

## 3. Replay both releases

```bash
HA_VERSION=<broken> npm run ha:reset && npm test -- --tag @<repo>-<issue>   # must fail on the named step
HA_VERSION=<fixed>  npm run ha:reset && npm test -- --tag @<repo>-<issue>   # must pass
```

- Hand both runs to **ha-bdd-run**. Record both run ids in your report.
- Red on the broken release for a different reason (setup, a moved selector) proves nothing. Fix the driver until it fails on the step the bug lives in.
- Never change Home Assistant itself in either run.
