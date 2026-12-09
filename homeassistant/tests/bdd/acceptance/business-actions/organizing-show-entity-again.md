---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} shows the \"{entity}\" on dashboards again"
---

# Business Action: Show a hidden entity again

Turns Visible back on in the entity's settings, so the next scenario on this instance finds it as before.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: organizing-show-entity-again
operations:
  - call:
      surface: web
      module: organizing
      verb: showAgain
    body:
      entity: $ENTITY
    assert:
      - expr: '.data.visible == true'
        check: "the entity is still hidden"
```
