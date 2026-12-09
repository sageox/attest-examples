---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} has a daily meter \"{meter}\" on the reading \"{reading}\" that keeps its total when its source is unavailable"
---

# Business Action: make meter always

Sensor always available on.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: helper-math-make-meter-always
operations:
  - call:
      surface: web
      module: helper-math
      verb: makeMeter
    body:
      meter: $METER
      reading: $READING
      tariffs: ""
      kind: "always"
    assert:
      - expr: '.data.created == true'
        check: "the meter was not created"
```
