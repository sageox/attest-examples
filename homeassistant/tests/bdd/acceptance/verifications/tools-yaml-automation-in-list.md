---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the automation \"{name}\" in the automation list"
---

# Verification: The hand-written automation is in the automation list

A fresh load of Settings > Automations lists the automation by its name,
loaded (on), not as a leftover.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: tools-yaml-automation-in-list
operations:
  - call:
      surface: web
      module: tools
      verb: automationInList
    body:
      name: $NAME
    assert:
      - expr: '.data.listed == true'
        check: the automation from the YAML configuration is listed
```
