---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the update among the updates waiting to be installed again"
---

# Verification: The update is waiting again

Updates lists it among the updates waiting once more.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: updates-update-waiting-again-listed
operations:
  - call:
      surface: web
      module: updates
      verb: listed
    body:
      where: "waiting"
    assert:
      - expr: '.data.waitingListed == true'
        check: the update is listed as waiting again
```
