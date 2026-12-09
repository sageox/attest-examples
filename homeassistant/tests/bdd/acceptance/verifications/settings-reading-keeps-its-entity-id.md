---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should find the battery reading still has its original entity ID, so automations that use it keep working"
---

# Verification: The reading keeps its entity ID

Renaming an entity or its device never changes the entity ID, so automations, scripts and dashboards that reference it keep working.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: settings-reading-keeps-its-entity-id
operations:
  - call:
      surface: web
      module: settings
      verb: readingEntityId
    assert:
      - expr: '.data.kept == true'
        check: the entity ID is unchanged after both renames, so nothing that uses it breaks
```
