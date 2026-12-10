---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the repair for the automation \"{automation_name}\" in the repairs list"
---

# Verification: The automation's repair is listed

Repairs lists the repair Home Assistant raised for that automation.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: repairs-automation-repair-listed
operations:
  - call:
      surface: web
      module: repairs
      verb: repairListed
    body:
      kind: "automation"
      name: $AUTOMATION_NAME
    assert:
      - expr: '.data.listed == true'
        check: the automation's repair is listed
```
