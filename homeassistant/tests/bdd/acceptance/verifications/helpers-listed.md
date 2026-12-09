---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the helper \"{helper}\" in the helper list"
---

# Verification: The helper is in the helper list

Opens Helpers fresh and searches for the helper's exact name (with this run's tag).

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: helpers-listed
operations:
  - call:
      surface: web
      module: helpers
      verb: isListed
    body:
      helper: $HELPER
    assert:
      - expr: '.data.listed == true'
        check: the helper is listed under its name
```
