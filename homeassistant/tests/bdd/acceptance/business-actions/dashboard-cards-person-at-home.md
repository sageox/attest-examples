---
doc-audience: human
status: validated
aliases:
  primary:
    - "the household member \"{person}\" is at home"
---

# Business Action: The household member is at home

Reads where Home Assistant says the person is (its REST state, read-only). The
seeded household member starts at home on every set-up instance; this step
never moves them.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-cards-person-at-home
operations:
  - call:
      surface: web
      module: dashboard-cards
      verb: personAtHome
    body:
      person: $PERSON
    assert:
      - expr: '.data.home == true'
        check: the household member is at home, as every set-up instance starts
```
