---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} reloads the toggle helpers from the YAML configuration"
---

# Business Action: Reload the toggle helpers

Tools > YAML > YAML configuration reloading > Input booleans: the toggle
helpers are read from the files again without a restart.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: config-access-reload-toggles
operations:
  - call:
      surface: web
      module: config-access
      verb: reloadToggles
    assert:
      - expr: '.data.reloaded == true'
        check: Home Assistant reloaded the toggle helpers
```
