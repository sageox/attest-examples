---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see how far along the update is"
---

# Verification: Progress is shown

While it installed, the dialog showed a progress bar with how far along it was.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: updates-progress-shown
operations:
  - call:
      surface: web
      module: updates
      verb: progressSeen
    assert:
      - expr: '.data.progressSeen == true'
        check: the dialog showed how far along the update was
```
