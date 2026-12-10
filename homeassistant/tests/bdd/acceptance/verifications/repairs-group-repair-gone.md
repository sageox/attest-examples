---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should not see the repair for the sensor group \"{group}\" in the repairs list"
---

# Verification: The sensor group's repair is gone

Repairs no longer lists it.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: repairs-group-repair-gone
operations:
  - call:
      surface: web
      module: repairs
      verb: repairListed
    body:
      kind: "group"
      name: $GROUP
      expect: "absent"
    assert:
      - expr: '.data.listed == false'
        check: the sensor group's repair is gone
```
