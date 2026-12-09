---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should no longer see the automation \"{name}\" in the automation list"
---

# Verification: The hand-written automation is gone from the automation list

A fresh load of Settings > Automations does not list it, and Home Assistant no
longer has it.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: tools-yaml-automation-not-in-list
operations:
  - call:
      surface: web
      module: tools
      verb: automationNotInList
    body:
      name: $NAME
    assert:
      - expr: '.data.absent == true'
        check: the automation taken out of the YAML configuration is gone
```
