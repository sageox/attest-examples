---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has set up the integration \"{integration}\" with the name \"{entry_name}\""
---

# Business Action: Set up an integration and name its entry

Add integration > Workday, with no country and the default days, then the entry menu > Rename (per-run tag).

```yaml runspec=fast
version: 2
source:
  kind: action
  id: integrations-set-up-with-a-name
operations:
  - call:
      surface: web
      module: integrations
      verb: setUpNamed
    body:
      integration: $INTEGRATION
      name: $ENTRY_NAME
    assert:
      - expr: '.data.added == true'
        check: the integration was set up
      - expr: '.data.renamed == true'
        check: the entry shows its new name
```
