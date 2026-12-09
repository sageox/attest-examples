---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} counts the lamp \"{lamp}\" over the last hour: times on, time on and share of the hour"
---

# Business Action: lamp stats

Create helper > History stats three times: count, time and ratio, start now minus 1 hour, end now.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: helper-math-lamp-stats
operations:
  - call:
      surface: web
      module: helper-math
      verb: makeLampStats
    body:
      lamp: $LAMP
    assert:
      - expr: '.data.created == true'
        check: "the three history readings were not created"
```
