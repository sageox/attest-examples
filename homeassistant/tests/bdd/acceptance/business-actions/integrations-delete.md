---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} deletes the integration \"{integration}\""
---

# Business Action: Delete the integration entry

From the entry's menu: Delete, confirming.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: integrations-delete
operations:
  - call:
      surface: web
      module: integrations
      verb: deleteEntry
    assert:
      - expr: '.data.confirmed == true'
        check: the person confirmed the deletion
```
