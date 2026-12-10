---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} removes the calendar \"{calendar}\" again"
---

# Business Action: Remove the calendar this run set up

Deletes its Local calendar entry (Settings > Integrations > Local calendar > the entry's menu > Delete), so the next scenario's event editor is not offered it.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: calendar-remove-calendar
operations:
  - call:
      surface: web
      module: integrations
      verb: deleteEntry
    body:
      name: $CALENDAR
    assert:
      - expr: '.data.confirmed == true'
        check: the delete was confirmed
```
