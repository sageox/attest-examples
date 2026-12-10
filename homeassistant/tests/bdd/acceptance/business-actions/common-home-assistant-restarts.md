---
doc-audience: human
status: validated
aliases:
  primary:
    - "Home Assistant restarts"
---

# Business Action: Home Assistant restarts

Restarts Home Assistant the way an administrator does: Settings > System, the
power icon, "Restart Home Assistant", then "Restart". Passes once the
frontend has lost its connection (HA really went down) and reconnected to a
running Home Assistant. The scenario's signed-in person must be an
administrator.

Tag every scenario that uses this step `@restart`. A restart takes the shared
`ready` instance offline for every scenario running beside it, so
`npm test` runs `@restart` scenarios in their own pass, one at a time.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: common-home-assistant-restarts
operations:
  - call:
      surface: web
      module: home
      verb: restart
    assert:
      - expr: '.data.wentAway == true'
        check: Home Assistant went down after the restart was confirmed
      - expr: '.data.cameBack == true'
        check: Home Assistant came back and its frontend reconnected
```
