---
doc-audience: human
status: validated
aliases:
  verification:
    - "no other entity should have changed"
---

# Verification: No other entity changed

Entities filtered to disabled ones: exactly the ones disabled before, plus the three.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: entities-no-other-changed
operations:
  - call:
      surface: web
      module: entities
      verb: disabledTogether
    assert:
      - expr: '.data.othersSame == true'
        check: no other entity was disabled or enabled
```
