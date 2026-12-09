---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the Map"
---

# Business Action: Open the Map

Opens the Map from its address and waits for it to draw.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: map-open
operations:
  - call:
      surface: web
      module: map
      verb: open
    assert:
      - expr: '.data.opened == true'
        check: the Map opened
```
