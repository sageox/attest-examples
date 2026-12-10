---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see all three entities marked as disabled in the entities list"
---

# Verification: All three are disabled

Entities filtered to disabled ones: the three are there.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: entities-disabled-together
operations:
  - call:
      surface: web
      module: entities
      verb: disabledTogether
    assert:
      - expr: '.data.all == true'
        check: all three entities are listed as disabled
```
