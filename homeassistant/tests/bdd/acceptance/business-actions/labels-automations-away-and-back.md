---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} goes to another page and comes back to the automations list"
---

# Business Action: Leave the automations list and come back

The Scenes tab, then the Automations tab again.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: labels-automations-away-and-back
operations:
  - call:
      surface: web
      module: labels
      verb: automationsAwayAndBack
    assert:
      - expr: '.data.back == true'
        check: the automations list is showing again
```
