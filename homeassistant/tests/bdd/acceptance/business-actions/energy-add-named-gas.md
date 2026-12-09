---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} adds the gas source \"{name}\" from \"{meter}\""
---

# Business Action: Add a gas source under a name

Settings > Dashboards > Energy > Gas > Add gas source: the meter and the display name.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: energy-add-named-gas
operations:
  - call:
      surface: web
      module: energy
      verb: addSource
    body:
      kind: gas
      meter: $METER
      name: $NAME
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the gas source
```
