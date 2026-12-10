---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} creates a person named \"{person_name}\" tracked by the device tracker \"{tracker_name}\""
---

# Business Action: Create a person tracked by a phone

Settings > People > Add person: the name, and the phone picked as the device that belongs to them.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: people-create-a-tracked-person
operations:
  - call:
      surface: web
      module: people
      verb: addTrackedPerson
    body:
      name: $PERSON_NAME
      tracker: $TRACKER_NAME
    assert:
      - expr: '.data.added == true'
        check: the person is listed in People
```
