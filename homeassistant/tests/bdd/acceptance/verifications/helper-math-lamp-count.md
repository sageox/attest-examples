---
doc-audience: human
status: validated
aliases:
  verification:
    - "the times the lamp \"{lamp}\" was on should be {count}"
---

# Verification: lamp count

The count reading.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: helper-math-lamp-count
operations:
  - call:
      surface: web
      module: helper-math
      verb: lampCount
    body:
      lamp: $LAMP
      count: $COUNT
    assert:
      - expr: '.data.matches == true'
        check: "the count differs: a state already on at the start of the window counts once, each later turn-on once more"
```
