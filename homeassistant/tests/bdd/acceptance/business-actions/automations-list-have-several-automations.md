---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has automations named \"{first}\", \"{second}\" and \"{third}\""
---

# Business Action: Have several automations

Three saved automations that start at sunset, created from pasted YAML. They share one per-run tag, so searching the list for it shows just them.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: automations-list-have-several-automations
operations:
  - call:
      surface: web
      module: automations
      verb: haveSeveral
    body:
      first: $FIRST
      second: $SECOND
      third: $THIRD
    assert:
      - expr: '.data.created == 3'
        check: all three automations were saved
```
