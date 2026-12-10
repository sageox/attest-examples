---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens Backups"
    - "{persona} tries to open Backups"
  verification:
    - "{persona} should see Backups"
---

# Business Action: Open Backups

Settings > System > Backups. Opened at its address, as a bookmark or a typed URL would, then
waits for whichever Home Assistant settles on: the screen, or a refusal.

- **opens / tries to open:** fails if HA never answers, or refuses an
  administrator. For someone without admin rights a refusal is HA's normal
  answer; a later step judges it, e.g. "Casey should be kept out of Backups
  and returned to their dashboard".
- **should see:** checks Backups is showing now, without navigating, so it can
  follow a reload or a restart.

To add a screen: copy this file with the name swapped, and add its row to
SCREENS in `drivers/web/home.ts`.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: common-open-backups
operations:
  - call:
      surface: web
      module: home
      verb: openScreen
    body:
      screen: Backups
    assert:
      - expr: '.data.outcome != "nothing"'
        check: Home Assistant answered by showing Backups or by refusing it
      - expr: '.data.adminWasRefused == false'
        check: an administrator was let into Backups
```

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: common-open-backups
operations:
  - call:
      surface: web
      module: home
      verb: onScreen
    body:
      screen: Backups
    assert:
      - expr: '.data.shown == true'
        check: Backups is showing
```
