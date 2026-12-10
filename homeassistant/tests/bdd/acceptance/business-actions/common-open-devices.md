---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens Devices"
    - "{persona} tries to open Devices"
  verification:
    - "{persona} should see Devices"
---

# Business Action: Open Devices

Settings > Devices & services > Devices. Opened at its address, as a bookmark or a typed URL would, then
waits for whichever Home Assistant settles on: the screen, or a refusal.

- **opens / tries to open:** fails if HA never answers, or refuses an
  administrator. For someone without admin rights a refusal is HA's normal
  answer; a later step judges it, e.g. "Casey should be kept out of Devices
  and returned to their dashboard".
- **should see:** checks Devices is showing now, without navigating, so it can
  follow a reload or a restart.

To add a screen: copy this file with the name swapped, and add its row to
SCREENS in `drivers/web/home.ts`.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: common-open-devices
operations:
  - call:
      surface: web
      module: home
      verb: openScreen
    body:
      screen: Devices
    assert:
      - expr: '.data.outcome != "nothing"'
        check: Home Assistant answered by showing Devices or by refusing it
      - expr: '.data.adminWasRefused == false'
        check: an administrator was let into Devices
```

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: common-open-devices
operations:
  - call:
      surface: web
      module: home
      verb: onScreen
    body:
      screen: Devices
    assert:
      - expr: '.data.shown == true'
        check: Devices is showing
```
