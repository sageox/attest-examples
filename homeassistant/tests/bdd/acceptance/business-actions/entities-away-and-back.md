---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} goes to another page and comes back to the entities list"
---

# Business Action: Leave the entities list and come back

The Devices tab, then the Entities tab again.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: entities-away-and-back
operations:
  - call:
      surface: web
      module: entities
      verb: awayAndBack
    assert:
      - expr: '.data.back == true'
        check: the entities list is showing again
```
