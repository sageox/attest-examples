---
doc-audience: human
status: validated
aliases:
  verification:
    - "the person \"{person_name}\" should be {presence} in Home Assistant"
---

# Verification: The person is home or away

Reads the person as Home Assistant reports them (its REST state, read-only), waiting up to 10 s. `presence` is `home` or `away`.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: people-person-presence
operations:
  - call:
      surface: web
      module: people
      verb: personIs
    body:
      name: $PERSON_NAME
      state: $PRESENCE
    assert:
      - expr: '.data.matches == true'
        check: Home Assistant knows whether the person is home from their phone
```
