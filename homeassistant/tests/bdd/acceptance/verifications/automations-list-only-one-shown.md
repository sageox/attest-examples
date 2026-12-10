---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see only the automation \"{automation}\" in the filtered automation list"
---

# Verification: Only one automation is left by the filter

The search box counts one automation ("Search 1 automation") and that automation is the one listed.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: automations-list-only-one-shown
operations:
  - call:
      surface: web
      module: automations
      verb: onlyOneShown
    body:
      automation: $AUTOMATION
    assert:
      - expr: '.data.onlyOneLeft == true'
        check: the filter leaves exactly one automation
      - expr: '.data.shown == true'
        check: it is the expected automation
```
