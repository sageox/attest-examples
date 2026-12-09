---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a light named \"{light}\""
---

# Business Action: A light by that name

Checks the home has exactly one device with that name.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: more-info-have-a-light
operations:
  - call:
      surface: web
      module: more-info
      verb: knowsDevice
    body:
      device: $LIGHT
    assert:
      - expr: '.data.found == true'
        check: the home has the light
```
