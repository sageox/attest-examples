---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should not see the helper \"{helper}\" in the helper list"
---

# Verification: The helper is not in the helper list

Searches Helpers for the name; for a renamed helper, the name it had before. Reads the list in place when it is already showing.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: helpers-not-listed
operations:
  - call:
      surface: web
      module: helpers
      verb: isNotListed
    body:
      helper: $HELPER
    assert:
      - expr: '.data.listed == false'
        check: no helper by that name is listed
```
