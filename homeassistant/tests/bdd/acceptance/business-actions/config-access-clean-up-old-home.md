---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} clears the old home's energy settings and deletes the backups \"{first}\" and \"{second}\""
---

# Business Action: Clean up the old home

At the old home: the energy settings emptied again, and both backups this
scenario made deleted.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: config-access-clean-up-old-home
operations:
  - call:
      surface: web
      module: config-access
      verb: cleanUpOldHome
    body:
      first: $FIRST
      second: $SECOND
    assert:
      - expr: '.data.cleared == true'
        check: "the energy settings are empty again"
      - expr: '.data.deleted == true'
        check: "both backups were deleted"
```
