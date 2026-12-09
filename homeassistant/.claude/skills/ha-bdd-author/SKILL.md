---
name: ha-bdd-author
description: Write a new Home Assistant customer-intent BDD scenario in this example, from Gherkin to driver verbs. Use for "add a BDD for <HA feature>", "cover <HA screen>", or "write a scenario".
---

# Author a Home Assistant BDD scenario

**A scenario proves a Home Assistant user can do something they came to do,
and checks what they would see.** Read `AGENTS.md` first; this skill is the
how.

## 1. Pick the intent

| Source | Gives you |
|---|---|
| Home Assistant's user docs (`home-assistant.io`) | Flows the docs promise; put the doc URL above the scenario (`*.docs.feature`) |
| Release notes | Experiences a release headlined (`@touted-<release>`) |
| A screen nobody covers yet | One intent per thing a person comes to that screen to do (`@intent-<screen>/<what>`) |
| A fixed upstream issue | A regression to replay: use **ha-bdd-regression** instead |

## 2. Write the Gherkin

- File: `tests/bdd/acceptance/features/<area>/<intent>.feature`. Areas: `onboarding`, `automations`, `dashboards`, `settings`, `system` (`common` holds harness checks).
- Personas: Riley, Morgan, Jordan, and Casey (non-admin household member). Never a real name.
- Reuse the shared `common-*.md` steps (reload, restart, kept out, device state, opens <Screen>) verbatim. A scenario that restarts Home Assistant carries `@restart`.
- Start from a fixture phrase, then the user's goal and what they see:

| Fixture slot | Given phrase |
|---|---|
| never set up, read-only | "is visiting a Home Assistant that nobody has set up yet" |
| a never-set-up instance to onboard (one per scenario) | "has just installed Home Assistant" |
| everything else | "is signed in to a Home Assistant with demo devices" |
| non-admin intents | "Casey is signed in as a household member without admin rights" |

- No selectors, entity ids or API names. Data a step needs is a quoted capture: `named "Porch light at sunset"`.

## 3. Map steps to verbs

- Reuse an existing phrase first: `grep -rh '^    - "' tests/bdd/acceptance/business-actions tests/bdd/acceptance/verifications`.
- New phrase: a file in `business-actions/` or `verifications/` named `<area>-<what>.md`, with a `runspec` calling `surface: web`, `module: <area>`, `verb: <name>`.
- Every `assert` carries a `check:` that says what failure means to the user.
- Assert positively (`.data.saved == true`). A negative or empty-string test (`.data.x != ""`) passes when the verb throws.

## 4. Write the driver verb

`tests/bdd/acceptance/drivers/web/<area>.ts` exports `verbs`. Use the helpers from `home.ts`:

| Helper | Use |
|---|---|
| `target(css, { text, textIncludes, within })` | Find a control inside HA's shadow DOM; `within` scopes to a component |
| `press` / `type` / `paste` | Real mouse and keyboard; a disabled control cannot be pressed |
| `waitFor(target)` / `waitForPath(re)` | Waits that also capture the step's screenshot |
| `goto(path)` | Navigate; use it again to prove something survives a reload |
| `read(projection)` | Read facts for an assertion. Never to click |
| `useSlot` / `typeFromEnv` | Pick a fixture slot; type the owner credential without seeing it |
| `originAtPort(ctx, 8196)` | The address that reaches a port inside the instance's container (8196 is forwarded per project); never build it from the URL |
| `hover(target)` | Rest the mouse on a control so hover-only UI shows (a card's edit menu, chart tooltips) |
| `drag(target, to \| { dx, dy }, { at })` | Press, move, let go: reorder lists, drop into zones. `at` picks where in `to` to let go |
| `setSlider(target, value)` | Drag a slider to a value in its own units (brightness is %); returns the value it settled on |
| `wheel(target, { deltaY, modifiers })` | Mouse wheel in 100 px notches; negative `deltaY` is up |
| `setViewport(PHONE_SCREEN \| null)` | Phone-sized layout; `null` restores the session's size |
| `attachFile(target, 'name.png')` | Press an upload control and answer its file chooser with a file from `tests/bdd/acceptance/fixtures/` |
| `attachDownload(target, 'name.tar')` | Same, with the newest file this scenario's browser downloaded, uploaded under that name |

Every helper takes `(ctx, …, label)` and screenshots the screen it leaves. All are real browser input: a disabled control refuses a drag, slide or upload, and a covered one refuses everything. `features/common/harness-input.feature` shows each one working.

<details>
<summary>Gesture patterns on HA 2026.11</summary>

- **Sortable lists** (dashboard cards, sections) decide before or after by which half you let go over: `drag(card, other, { at: { x: 0.25, y: 0.25 } })` lands in front.
- **Charts** (history, energy) zoom only with Control held: `wheel(chart, { deltaY: -300, modifiers: ['Control'] })`. Their zoom bar's handles are `[role="slider"]` with aria values to assert on.
- **Hover-only controls** stay transparent to the mouse until hovered; target them through `:hover`, e.g. `within: 'hui-card-edit-mode:hover'`.
- **Files**: drop the file in `tests/bdd/acceptance/fixtures/` (synthetic content only); every session gets it read-only. Upload buttons that build their own `<input>` (Media > Add media) work too.
- **A file the scenario downloaded** (a backup, a log): download it in an earlier step, then `attachDownload(ctx, control, 'my-backup.tar', label)`. It waits up to 30 s for the download to finish and returns `{ bytes }`. Name it the way HA expects: the backup upload refuses anything not `*.tar`. Fails as `ha-ui.no-download` if nothing was downloaded. `features/common/fixture.feature` round-trips a backup.
- **Screen size** lasts until changed or the scenario ends. Put it back before steps that assume a desktop.

</details>

<details>
<summary>Blueprints imported by link: the suite's blueprint server</summary>

`scripts/ha.sh up` also starts a small server that hands Home Assistant the blueprint YAML in `tests/bdd/acceptance/fixtures/blueprints/`. Paste its link into HA's import dialog as a person would; only the HA containers can reach it.

| Link to paste | Serves |
|---|---|
| `http://blueprints:8080/<name>.<tag>.yaml` | `<name>.yaml` |
| `http://blueprints:8080/<name>.<tag>.yaml?version=2` | `<name>.v2.yaml`: the author's update |

- `<tag>` is a fresh random suffix per run (`pasteNamed` style). HA names the saved blueprint after it (`blueprints/<name>.<tag>`), so runs never collide on `ready`.
- The query is not part of that name: importing `?version=2` of the same link makes HA offer to overwrite, the update path. HA then stores the `?version=2` link as the blueprint's source.
- `motion-light.yaml` and `motion-light.v2.yaml` ship as a ready pair. Add new ones as `<name>.yaml` (lowercase, hyphens), with synthetic content only.

</details>

<details>
<summary>Data every set-up instance already has (seeded by <code>scripts/ha.sh up</code>)</summary>

A container started minutes ago has no past. `up` seeds each `ready` instance through HA's own APIs (`recorder/import_statistics`, `device_tracker.see`, `person/create`), never its config. Values repeat every day, so totals are exact whatever the date.

| Data | Where a person sees it | Seeded value |
|---|---|---|
| "Total energy 1" (`sensor.total_energy_kwh`) | Energy, statistic cards | 12 kWh a day, peak 17:00-22:00 (1 kWh/h) |
| "Total energy 2" (`sensor.total_energy_mwh`) | use as solar production | 8 kWh a day (0.008 MWh), 08:00-18:00, peak 12:00-14:00 |
| "Total gas 1" (`sensor.total_gas_m3`) | Energy, gas | 3.6 m³ a day |
| "Outside Temperature" history | History, more-info | hourly, 9.0 °C at 03:00 to 19.0 °C at 15:00, whole days before today |
| "Taylor Example", tracked by "Taylor's phone" | Map, People, person state | at home (`home`), no login |

- Hours are UTC, the fixture's time zone. Energy rows run 14 days back to the last full hour; "this week" and "the week before" both have data.
- Energy rows only: Energy's settings (which meter is grid, solar, gas) stay empty. A scenario picks the sources itself.
- `features/common/fixture.feature` proves each kind. Never change these rows or Taylor in a scenario: the next scenario on that instance relies on them. A scenario that moves someone between zones adds its own person and tracker (`people.ts` reports with `device_tracker.see` from Tools > Actions).

</details>

<details>
<summary>One instance per scenario: pools, and what that means for a scenario</summary>

- `up` starts 4 `ready` instances and 2 never-set-up `onboarding` instances (`HA_READY_INSTANCES`, `HA_ONBOARDING_INSTANCES`). Each scenario holds its own while it runs (`tests/bdd/instance-pool.ts`); its personas share it.
- So concurrent scenarios never change the same demo light, and every "has just installed Home Assistant" scenario gets a never-set-up instance. A used one is recycled after the scenario.
- State still outlives a scenario: the next one on that instance sees what it left. Keep making names unique per run and clean up.
- The run report says which instance a scenario held: diagnostic `ha.instance-lease`.

</details>

<details>
<summary>Home Assistant UI patterns that save an hour</summary>

- Target by component tag plus visible text: `target('ha-button', { text: 'Save', within: 'ha-automation-editor' })`.
- Editor overflow menus: `ha-icon-button[aria-haspopup="menu"]`, then `ha-dropdown-item[value="<action>"]`.
- The YAML editor is `.cm-content` inside `ha-code-editor`. Dialogs are `ha-dialog-*` hosts.
- Tags and values move between releases. When a selector breaks, read `home-assistant/frontend` at that release tag before changing it.
- Scenarios take turns on each `ready` instance: add a random suffix to anything you create (`pasteNamed` shows how) and assert on that exact name.
- Never assume a demo device's starting state: an earlier scenario on the same instance may have changed it. Set the state inside the scenario first.

</details>

## 5. Assert the outcome, then run it

- Assert what persists: it is listed after a fresh `goto`, the entity state changed, the card is still on the dashboard.
- `npm run check`, then hand the run to **ha-bdd-run** (a cheap-model runner).
- A run that fails on Home Assistant itself goes to **ha-bdd-triage**. Never change Home Assistant to make it pass, and never write a guess about its behavior into this public repository.
