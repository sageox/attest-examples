---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the person \"{person_name}\" in the people list"
---

# Verification: The person is listed

A fresh load of Settings > People lists the person by name.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: people-person-is-listed
operations:
  - call:
      surface: web
      module: people
      verb: personListed
    body:
      name: $PERSON_NAME
    assert:
      - expr: '.data.listed == true'
        check: the person shows up in People
```
