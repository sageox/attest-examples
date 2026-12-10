---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} keeps analytics sharing turned off"
---

# Business Action: Keep analytics sharing off

Checks that every analytics switch starts off (sharing is opt-in), then
continues without turning any on.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: keep-analytics-off
operations:
  - call:
      surface: web
      module: onboarding
      verb: keepAnalyticsOff
    assert:
      - expr: '.data.allOff == true'
        check: every analytics switch was off by default
```
