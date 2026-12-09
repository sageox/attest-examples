---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the update in the list of updates"
---

# Verification: The update is in the list

Updates lists it among the updates waiting.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: updates-update-listed
operations:
  - call:
      surface: web
      module: updates
      verb: listed
    body:
      where: "waiting"
    assert:
      - expr: '.data.waitingListed == true'
        check: the update is listed as waiting
```
