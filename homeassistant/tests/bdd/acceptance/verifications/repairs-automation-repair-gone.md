---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should not see the repair for the automation \"{automation_name}\" in the repairs list"
---

# Verification: The automation's repair is gone

Repairs no longer lists it.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: repairs-automation-repair-gone
operations:
  - call:
      surface: web
      module: repairs
      verb: repairListed
    body:
      kind: "automation"
      name: $AUTOMATION_NAME
      expect: "absent"
    assert:
      - expr: '.data.listed == false'
        check: the automation's repair is gone
```
