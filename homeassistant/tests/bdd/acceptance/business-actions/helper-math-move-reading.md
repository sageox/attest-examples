---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} moves the reading \"{reading}\" to {value}"
---

# Business Action: move reading

Sets the reading and waits until the sensor and every threshold flag built on it have taken it in.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: helper-math-move-reading
operations:
  - call:
      surface: web
      module: helper-math
      verb: moveReading
    body:
      reading: $READING
      value: $VALUE
    assert:
      - expr: '.data.moved == true'
        check: "the reading, or a flag built on it, never took the new value"
```
