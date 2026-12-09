---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} adds the solar production \"{name}\" from \"{meter}\""
---

# Business Action: Add solar production under a name

Settings > Dashboards > Energy > Add solar production: the meter and the display name.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: energy-add-named-source
operations:
  - call:
      surface: web
      module: energy
      verb: addSource
    body:
      kind: solar
      meter: $METER
      name: $NAME
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the solar production
```
