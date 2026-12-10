---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} removes the entry \"{entry_name}\" from the integration \"{integration}\""
---

# Business Action: Remove a named entry

The entry menu > Delete, then confirm. Puts the instance back the way the scenario found it.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: integrations-remove-named-entry
operations:
  - call:
      surface: web
      module: integrations
      verb: removeNamedEntry
    body:
      name: $ENTRY_NAME
      integration: $INTEGRATION
    assert:
      - expr: '.data.confirmed == true'
        check: the delete was confirmed
```
