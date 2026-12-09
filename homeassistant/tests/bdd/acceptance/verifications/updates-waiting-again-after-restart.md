---
doc-audience: human
status: validated
aliases:
  verification:
    - "the updates should be waiting to be installed again"
---

# Verification: The demo's updates are waiting again

Home Assistant reports the updates this scenario installed as waiting again: the restart put the shared instance back as it found it.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: updates-waiting-again-after-restart
operations:
  - call:
      surface: web
      module: updates
      verb: waitingAgain
    assert:
      - expr: '.data.waiting == true'
        check: the updates are waiting again
```
