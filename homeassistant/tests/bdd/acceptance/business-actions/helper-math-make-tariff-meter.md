---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} has a daily meter \"{meter}\" on the reading \"{reading}\" with the tariffs {tariffs}"
---

# Business Action: make tariff meter

Create helper > Utility meter, daily, with tariffs.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: helper-math-make-tariff-meter
operations:
  - call:
      surface: web
      module: helper-math
      verb: makeMeter
    body:
      meter: $METER
      reading: $READING
      tariffs: $TARIFFS
      kind: "default"
    assert:
      - expr: '.data.created == true'
        check: "the meter and its tariff readings were not created"
```
