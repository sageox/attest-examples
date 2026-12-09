---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens Lights"
    - "{persona} tries to open Lights"
  verification:
    - "{persona} should see Lights"
---

# Business Action: Open Lights

The Overview's Lights summary dashboard, for everyone. Opened at its address, as a bookmark or a typed URL would, then
waits for whichever Home Assistant settles on: the screen, or a refusal.

- **opens / tries to open:** fails if HA never answers, or refuses an
  administrator. Everyone in the household may open Lights.
- **should see:** checks Lights is showing now, without navigating, so it can
  follow a reload or a restart.

To add a screen: copy this file with the name swapped, and add its row to
SCREENS in `drivers/web/home.ts`.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: common-open-lights
operations:
  - call:
      surface: web
      module: home
      verb: openScreen
    body:
      screen: Lights
    assert:
      - expr: '.data.outcome != "nothing"'
        check: Home Assistant answered by showing Lights or by refusing it
      - expr: '.data.adminWasRefused == false'
        check: an administrator was let into Lights
```

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: common-open-lights
operations:
  - call:
      surface: web
      module: home
      verb: onScreen
    body:
      screen: Lights
    assert:
      - expr: '.data.shown == true'
        check: Lights is showing
```
