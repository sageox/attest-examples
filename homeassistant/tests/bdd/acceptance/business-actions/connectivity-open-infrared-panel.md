---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the panel that lists infrared and radio devices"
---

# Business Action: Open the infrared devices panel

Settings > Connectivity > Infrared > its devices.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: connectivity-open-infrared-panel
operations:
  - call:
      surface: web
      module: connectivity
      verb: openInfraredPanel
    assert:
      - expr: '.data.opened == true'
        check: the infrared devices are listed
```
