---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the repair for the sensor group \"{group}\" in the repairs list"
---

# Verification: The sensor group's repair is listed

Repairs lists the repair for that sensor group (reads the page in place, so it can follow "show ignored").

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: repairs-group-repair-listed
operations:
  - call:
      surface: web
      module: repairs
      verb: repairListed
    body:
      kind: "group"
      name: $GROUP
    assert:
      - expr: '.data.listed == true'
        check: the sensor group's repair is listed
```
