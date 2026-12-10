# Dokploy end-to-end scenarios

**Plain-language scenarios of Dokploy's web UI, run in a real browser against disposable Dokploy instances.**

Each checks what a user would check last: the app answers on its domain, the variable is in the container, the setup page is gone.

```mermaid
flowchart LR
    F["Scenario<br/>(plain language)"] --> A["attest exec"]
    A --> VM["microVM<br/>real Chromium"]
    VM -->|"http://host-LAN-IP:31xx"| D["Dokploy instance<br/>own Docker, Swarm, Traefik"]
    D --> P["deployed app<br/>on its domain"]
    A --> R["Run report<br/>screenshot per step"]
```

## Run it

```bash
pnpm install
pnpm fixture:up                 # isolated Dokploy instances, about 4 min cold
pnpm compile                    # scenarios → plans (no instance needed)
ANTHROPIC_API_KEY=unused pnpm exec attest exec --app . --sessions 2
pnpm report                     # HTML report, a screenshot per step
```

- **Pin a release:** `DOKPLOY_VERSION=v0.31.4 pnpm fixture:up`.
- **Test your own branch:** build the image on the same Docker daemon (see Dokploy's CONTRIBUTING.md), then `DOKPLOY_IMAGE=dokploy/dokploy:local pnpm fixture:up`.
- **The model key:** every shipped scenario is deterministic and spends no tokens, but Attest refuses a browser run without a declared model, so any value works.

<details>
<summary>Once per machine: Docker, Shuru and the session image</summary>

- **Docker:** Colima works; the fixture uses the `colima` context by default (`DOKPLOY_DOCKER_CONTEXT`).
- **Shuru 0.7 or newer**, the microVM the browser runs in (Apple Silicon or ARM64 Linux): `brew tap superhq-ai/tap && brew install shuru`.
- **Session image**, idempotent: `bash node_modules/@sageox/attest/scripts/attest-base/build.sh`.

</details>

## What's covered

| Area | Runnable |
|---|---|
| First run: setup page, first admin, setup closes afterwards | 3 |
| Applications: a variable reaches the container | 1 |
| Applications: deploy an image to a domain, stop and start, a failed deploy keeps the old one, deployment history | 4 |
| Domains: add, rename, delete, switch off and on, generated domain | 5 |
| Compose: services run, edits leave no stale containers, stack mode, stop and start, domains, variables | 13 |
| Databases: each of six engines is reachable from an app at its internal URL | 1 outline, 6 rows |
| Deployment logs: read through to the end, failure names the missing image | 2 |
| Team: a member is refused by the server until granted, invitations, API keys | 6, one outline of 5 rows |
| Server: Traefik restart and reload keep domains answering | 2 |

`pnpm compile` prints the current totals. The scenarios are written against Dokploy v0.31.4's screens. Every `@pending` scenario is a specified intent waiting for its steps.

## How an instance is built

| Slot | Instances | State |
|---|---|---|
| `fresh` | 1, UI port 3100 | Never set up. Read-only scenarios only. |
| `onboarding` | `DOKPLOY_ONBOARDING_INSTANCES`, from 3101 | Never set up; each journey holds one, and it is reset afterwards. |
| `ready` | `DOKPLOY_READY_INSTANCES`, from 3110 | First admin, a member, and a demo project, created over the API. |

<details>
<summary>Isolation, the demo project and credentials</summary>

- **Isolation:** each instance is a privileged `docker:dind` container with its own Docker daemon and Swarm, running the same steps as `install.sh`. Deploys, `dokploy-network` and Traefik never collide between instances.
- **Ports:** each instance publishes its UI and its Traefik HTTP port (UI + 100) on the host's LAN address, which is how the browser in its microVM reaches them.
- **The demo project:** "Demo", environment "production", a Postgres "demo-db", and an app "probe" (busybox) that serves its own environment at `/env.txt` on its domain. Reading it back is how a scenario proves a value reached the container.
- **Domains:** `probe.<lan-ip-dashed>.sslip.io`, the way Dokploy's own generated domains resolve.
- **Credentials:** random per run, in `.dokploy/<project>/` (mode 0600, gitignored). The session types them without the value passing through step code.
- **Exposure:** a never-set-up instance's setup page is reachable from your LAN while the fixture runs. Run it on a network you trust, and `pnpm fixture:down` when done.

</details>

## Writing a scenario

- **Customer intent, in their words:** what they want and what they'd check, never which button.
- **Check the outcome, not the toast:** read the running app (the probe), reload, redeploy.
- **Never change Dokploy to make a scenario pass.** Report a failing scenario with the Dokploy version it ran on.

<details>
<summary>Layers</summary>

| Layer | Owns |
|---|---|
| `acceptance/features/<area>/*.feature` | Customer intent; data a step needs is a quoted capture |
| `acceptance/business-actions/`, `verifications/` | Phrase → driver verb, with what a failure means to the user |
| `acceptance/drivers/web/<area>.ts` | Dokploy screens and controls; `ui.ts` holds the shared helpers |
| `executors/dokploy.ts` | Slot addresses, credentials, typing into code editors |
| `fixture/` | Disposable instances (`dokploy.sh`) and API seeding (`seed.mjs`) |

</details>
