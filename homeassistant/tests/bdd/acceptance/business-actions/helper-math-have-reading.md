---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} has a reading named \"{reading}\" at {value}"
---

# Business Action: have reading

A number and an on/off switch behind a template sensor, so the scenario moves the reading and takes it offline when a step says so.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: helper-math-have-reading
operations:
  - call:
      surface: web
      module: helper-math
      verb: haveReading
    body:
      reading: $READING
      value: $VALUE
    assert:
      - expr: '.data.created == true'
        check: "the reading sensor never showed the value it was set to"
```
