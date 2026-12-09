---
doc-audience: human
status: validated
aliases:
  verification:
    - "the \"{climate}\" should still be set to the new temperature when {persona} reloads the page"
---

# Verification: The thermostat keeps its new target after a reload

A fresh load of the Climate dashboard reads the thermostat's target from Home
Assistant; it must be the one the owner just set.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboards-thermostat-holds
operations:
  - call:
      surface: web
      module: dashboards
      verb: climateAfterReload
    body:
      climate: $CLIMATE
    assert:
      - expr: '.data.held == true'
        check: the new target temperature reached Home Assistant and stayed
```
