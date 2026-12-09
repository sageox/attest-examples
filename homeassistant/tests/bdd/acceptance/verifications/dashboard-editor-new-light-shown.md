---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the new light in the automatic section without editing it"
---

# Verification: The new light is in the automatic section

Opens the dashboard fresh, without touching its configuration, and looks for the light that was just moved onto the floor.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboard-editor-new-light-shown
operations:
  - call:
      surface: web
      module: dashboard-editor
      verb: newestLightShown
    assert:
      - expr: '.data.shown == true'
        check: the automatic section picked up the new light by itself
```
