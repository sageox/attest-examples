---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} turns the automation back on"
---

# Business Action: Turn the automation back on

Editor menu > Enable. Whether it took effect is judged by what the automation does next.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automations-enable
operations:
  - call:
      surface: web
      module: automations
      verb: setEnabled
    body:
      enabled: "yes"
    assert:
      - expr: '.data.enabled == true'
        check: Enable was chosen
```
