---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens Home Assistant"
---

# Business Action: Open Home Assistant

Opens the root of whichever instance the scenario's Given step chose, the
way someone types the address into a browser.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: open-home-assistant
operations:
  - call:
      surface: web
      module: home
      verb: open
    assert:
      - expr: '.data.opened == true'
        check: Home Assistant answered at its address
```
