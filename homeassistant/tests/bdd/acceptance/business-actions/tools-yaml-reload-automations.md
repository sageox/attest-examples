---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} reloads automations without restarting Home Assistant"
---

# Business Action: Reload automations without restarting

Tools > YAML > YAML configuration reloading > Automations.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: tools-yaml-reload-automations
operations:
  - call:
      surface: web
      module: tools
      verb: reloadAutomations
    assert:
      - expr: '.data.reloaded == true'
        check: Home Assistant reported the reload done
```
