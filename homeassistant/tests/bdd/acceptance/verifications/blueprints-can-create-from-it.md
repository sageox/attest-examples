---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should be able to create an automation from that blueprint for the \"{device}\""
---

# Verification: An automation can be made from the blueprint

Creates an automation from the blueprint for the entity and saves it.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: blueprints-can-create-from-it
operations:
  - call:
      surface: web
      module: automations
      verb: automationFromImported
    body:
      device: $DEVICE
    assert:
      - expr: '.data.editing == true'
        check: the blueprint form opened
      - expr: '.data.saved == true'
        check: the automation was saved
```
