---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should not see the update among the updates waiting to be installed"
---

# Verification: Not among those waiting

Updates no longer lists it among the updates waiting.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: updates-update-not-waiting
operations:
  - call:
      surface: web
      module: updates
      verb: listed
    body:
      where: "not-waiting"
    assert:
      - expr: '.data.waitingListed == false'
        check: the update is not listed as waiting
```
