---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} turns all analytics sharing off again"
---

# Business Action: Turn all analytics sharing off

Settings > System > Analytics: "Basic analytics" off, which takes Usage and
Statistical data with it, and Diagnostics off if it was on. Leaves the
installation sharing nothing, the way the scenario found it.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: analytics-turn-sharing-off
operations:
  - call:
      surface: web
      module: analytics
      verb: turnSharingOff
    assert:
      - expr: '.data.allOff == true'
        check: every analytics switch shows off
```
