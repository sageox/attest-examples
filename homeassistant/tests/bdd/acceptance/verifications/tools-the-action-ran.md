---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see that the action ran"
---

# Verification: The action ran

The Perform action button turned green: Home Assistant ran the action without an error.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: tools-the-action-ran
operations:
  - call:
      surface: web
      module: tools
      verb: actionRan
    assert:
      - expr: '.data.ran == true'
        check: the Perform action button reported success
```
