---
doc-audience: human
status: validated
aliases:
  verification:
    - "the \"{light}\" should still be off when {persona} reloads the page"
---

# Verification: The light stays off after a reload

A fresh load of the Lights dashboard reads the light's state from Home
Assistant, not from the open tab, so Off here means the house really changed.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboards-light-stays-off
operations:
  - call:
      surface: web
      module: dashboards
      verb: lightAfterReload
    body:
      light: $LIGHT
    assert:
      - expr: '.data.state == "Off"'
        check: the light is still off after a reload, so the switch reached Home Assistant
```
