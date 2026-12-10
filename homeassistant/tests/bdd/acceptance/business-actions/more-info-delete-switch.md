---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} deletes the switch \"{switch_name}\" again"
---

# Business Action: Delete the switch this scenario made

Deletes the Toggle helper this scenario made (its settings > Delete, confirmed).

```yaml runspec=primary
version: 2
source:
  kind: action
  id: more-info-delete-switch
operations:
  - call:
      surface: web
      module: more-info
      verb: deleteToggle
    body:
      name: $SWITCH_NAME
    assert:
      - expr: '.data.deleted == true'
        check: the switch is gone
```
