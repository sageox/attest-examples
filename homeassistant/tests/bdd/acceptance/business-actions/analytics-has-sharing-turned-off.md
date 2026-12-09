---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has analytics sharing turned off"
---

# Business Action: Analytics sharing starts off

Settings > System > Analytics. Turns off any analytics switch an earlier run
left on, so the scenario starts from nothing shared.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: analytics-has-sharing-turned-off
operations:
  - call:
      surface: web
      module: analytics
      verb: ensureSharingOff
    assert:
      - expr: '.data.allOff == true'
        check: nothing is shared with the Home Assistant project when the scenario starts
```
