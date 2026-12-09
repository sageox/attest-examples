---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the menu of the card under the pointer"
---

# Business Action: Open the pointed card's menu

Presses the menu button of the card the pointer rests on. Without the hover
Home Assistant leaves that button transparent to the mouse.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: harness-input-open-hovered-card-menu
operations:
  - call:
      surface: web
      module: harness-input
      verb: openHoveredCardMenu
    assert:
      - expr: '.data.opened == true'
        check: the card's menu opened
```
