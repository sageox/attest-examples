---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} enables the three entities again together"
---

# Business Action: Enable the entities again

Entities filtered to disabled ones, the same search and selection, then Action > Enable selected. Puts the demo back for every other scenario.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: entities-enable-together
operations:
  - call:
      surface: web
      module: entities
      verb: enableTogether
    assert:
      - expr: '.data.confirmed == true'
        check: Home Assistant asked to confirm enabling them, and it was confirmed
```
