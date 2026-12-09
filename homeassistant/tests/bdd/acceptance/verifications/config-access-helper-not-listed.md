---
doc-audience: human
status: draft
aliases:
  verification:
    - "{persona} should not see the helper \"{helper}\" among the helpers"
---

# Verification: A helper is not in the helper list

Settings > Helpers, freshly loaded and searched for the name: no row for
it. A failure means Home Assistant loaded a helper it should not have.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: config-access-helper-not-listed
operations:
  - call:
      surface: web
      module: config-access
      verb: helperNotListed
    body:
      helper: $HELPER
    assert:
      - expr: '.data.absent == true'
        check: the helper is not in the helper list
```
