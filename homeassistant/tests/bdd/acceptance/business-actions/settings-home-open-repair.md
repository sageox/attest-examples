---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the repair \"{title}\" from Settings"
---

# Business Action: Open a repair from Settings

Presses the repair in the card at the top of Settings and waits for its
details to open.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: settings-home-open-repair
operations:
  - call:
      surface: web
      module: settings-home
      verb: openRepair
    body:
      title: $TITLE
    assert:
      - expr: '.data.opened == true'
        check: the repair's details opened
```
