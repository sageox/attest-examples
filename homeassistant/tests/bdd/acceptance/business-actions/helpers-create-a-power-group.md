---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} creates a group helper named \"{helper}\" that adds up the power sensors \"{first}\" and \"{second}\""
---

# Business Action: A sensor group that sums

Helpers > Create helper > Group > Sensor group: the name, the two sensors, Sum.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: helpers-create-a-power-group
operations:
  - call:
      surface: web
      module: helpers
      verb: createPowerGroup
    body:
      helper: $HELPER
      first: $FIRST
      second: $SECOND
    assert:
      - expr: '.data.created == true'
        check: Home Assistant created the group
```
