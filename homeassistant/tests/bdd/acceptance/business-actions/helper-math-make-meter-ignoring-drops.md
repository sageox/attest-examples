---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} has a daily meter \"{meter}\" on the reading \"{reading}\" that ignores a drop and goes unavailable with its source"
---

# Business Action: make meter ignoring drops

Periodically resetting on, net consumption off, always available off.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: helper-math-make-meter-ignoring-drops
operations:
  - call:
      surface: web
      module: helper-math
      verb: makeMeter
    body:
      meter: $METER
      reading: $READING
      tariffs: ""
      kind: "default"
    assert:
      - expr: '.data.created == true'
        check: "the meter was not created"
```
