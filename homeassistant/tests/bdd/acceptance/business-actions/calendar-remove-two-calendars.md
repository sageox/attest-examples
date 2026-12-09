---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} removes the calendars \"{first}\" and \"{second}\" again"
---

# Business Action: Remove both calendars this run set up

Deletes each Local calendar entry from Settings > Integrations.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: calendar-remove-two-calendars
operations:
  - call:
      surface: web
      module: integrations
      verb: deleteEntry
    body:
      name: $FIRST
    assert:
      - expr: '.data.confirmed == true'
        check: the first delete was confirmed
  - call:
      surface: web
      module: integrations
      verb: deleteEntry
    body:
      name: $SECOND
    assert:
      - expr: '.data.confirmed == true'
        check: the second delete was confirmed
```
