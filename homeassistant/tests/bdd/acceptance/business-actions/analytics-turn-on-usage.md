---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} turns on sharing of usage statistics"
---

# Business Action: Turn on sharing of usage statistics

Settings > System > Analytics, the "Usage" switch. Home Assistant saves it the
moment it flips, and turns Basic analytics on with it.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: analytics-turn-on-usage
operations:
  - call:
      surface: web
      module: analytics
      verb: turnUsageOn
    assert:
      - expr: '.data.usage == true'
        check: the Usage switch shows on after Jordan flipped it
```
