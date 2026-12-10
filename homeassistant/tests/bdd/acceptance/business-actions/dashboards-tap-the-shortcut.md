---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} taps the \"{destination}\" shortcut"
---

# Business Action: Tap the shortcut

Taps the shortcut card on the dashboard that is open.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboards-tap-the-shortcut
operations:
  - call:
      surface: web
      module: dashboards
      verb: tapShortcut
    body:
      destination: $DESTINATION
    assert:
      - expr: '.data.tapped == true'
        check: the owner could tap the shortcut card
```
