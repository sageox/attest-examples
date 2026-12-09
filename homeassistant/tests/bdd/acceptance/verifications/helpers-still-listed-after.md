---
doc-audience: human
status: validated
aliases:
  verification:
    - "the helper \"{helper}\" should still be in the helper list after the {when}"
---

# Verification: The helper is still listed after a reload or restart

Reads the helper list the page shows when it is the helper list, or opens it, and searches for the helper's exact name.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: helpers-still-listed-after
operations:
  - call:
      surface: web
      module: helpers
      verb: stillListed
    body:
      helper: $HELPER
    assert:
      - expr: '.data.listed == true'
        check: the helper is still listed
```
