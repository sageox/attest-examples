---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens Dashboards"
    - "{persona} tries to open Dashboards"
  verification:
    - "{persona} should see Dashboards"
---

# Business Action: Open Dashboards

Settings > Dashboards. Opened at its address, as a bookmark or a typed URL would, then
waits for whichever Home Assistant settles on: the screen, or a refusal.

- **opens / tries to open:** fails if HA never answers, or refuses an
  administrator. For someone without admin rights a refusal is HA's normal
  answer; a later step judges it, e.g. "Casey should be kept out of Dashboards
  and returned to their dashboard".
- **should see:** checks Dashboards is showing now, without navigating, so it can
  follow a reload or a restart.

To add a screen: copy this file with the name swapped, and add its row to
SCREENS in `drivers/web/home.ts`.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: common-open-dashboards
operations:
  - call:
      surface: web
      module: home
      verb: openScreen
    body:
      screen: Dashboards
    assert:
      - expr: '.data.outcome != "nothing"'
        check: Home Assistant answered by showing Dashboards or by refusing it
      - expr: '.data.adminWasRefused == false'
        check: an administrator was let into Dashboards
```

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: common-open-dashboards
operations:
  - call:
      surface: web
      module: home
      verb: onScreen
    body:
      screen: Dashboards
    assert:
      - expr: '.data.shown == true'
        check: Dashboards is showing
```
