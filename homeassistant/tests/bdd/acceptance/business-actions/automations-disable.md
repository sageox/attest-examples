---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} disables the automation"
---

# Business Action: Disable the automation

Editor menu > Disable. The editor then says the automation is disabled.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automations-disable
operations:
  - call:
      surface: web
      module: automations
      verb: setEnabled
    body:
      enabled: "no"
    assert:
      - expr: '.data.enabled == false'
        check: the editor shows the automation is disabled
```
