---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} picks the icon \"{icon}\" for the switch"
---

# Business Action: Pick an icon for the switch

Opens the icon field in the open settings, searches the icon and picks it; nothing is saved yet.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: more-info-pick-switch-icon
operations:
  - call:
      surface: web
      module: more-info
      verb: pickIconInSettings
    body:
      icon: $ICON
    assert:
      - expr: '.data.picked == true'
        check: the icon field shows the icon picked
```
