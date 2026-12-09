---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has an entity named \"{entity_name}\" that no integration provides any more"
---

# Business Action: An entity nothing provides

A sensor announces itself over MQTT once (not kept by the broker); then MQTT is reloaded from its integration page, and nothing announces the sensor again. The name carries a per-run tag.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: entities-have-an-orphan
operations:
  - call:
      surface: web
      module: entities
      verb: haveOrphan
    body:
      entity: $ENTITY_NAME
    assert:
      - expr: '.data.orphaned == true'
        check: Home Assistant keeps the entity but nothing provides it
```
