---
doc-audience: human
status: validated
aliases:
  verification:
    - "the three entities should be available again in Home Assistant"
---

# Verification: The entities are back

Reads Home Assistant's states, waiting up to 90 s: enabling sets the integration up again 30 s after the change.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: entities-available-together
operations:
  - call:
      surface: web
      module: entities
      verb: availableTogether
    assert:
      - expr: '.data.back == true'
        check: all three entities are live again
```
