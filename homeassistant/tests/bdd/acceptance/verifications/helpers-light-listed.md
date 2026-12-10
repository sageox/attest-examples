---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the light made from the template switch \"{helper}\" in the helper list"
---

# Verification: The light made from a switch is listed among the helpers

Searches the helper list for the name: one row should be the light (its entity id starts with light.), the "Change device type of a switch" helper Home Assistant added.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: helpers-light-listed
operations:
  - call:
      surface: web
      module: helpers
      verb: lightListed
    body:
      helper: $HELPER
    assert:
      - expr: '.data.listed == true'
        check: the light is listed among the helpers
```
