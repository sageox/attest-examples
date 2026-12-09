---
doc-audience: human
status: draft
aliases:
  verification:
    - "{persona} should see the helpers \"{first}\" and \"{second}\" among the helpers"
---

# Verification: Both helpers are in the helper list

Settings > Helpers, freshly loaded and searched for each name.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: config-access-helpers-listed
operations:
  - call:
      surface: web
      module: config-access
      verb: helpersListed
    body:
      first: $FIRST
      second: $SECOND
    assert:
      - expr: '.data.first == true'
        check: the first helper is in the helper list
      - expr: '.data.second == true'
        check: the second helper is in the helper list
```
