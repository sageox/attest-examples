---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should not see the calendar \"{calendar_name}\" in the entities list"
---

# Verification: The calendar is gone from Entities

Settings > Entities, searched for the calendar, no longer lists it: deleting the integration took its entity with it.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: integrations-calendar-not-in-entities
operations:
  - call:
      surface: web
      module: integrations
      verb: calendarNotInEntities
    body:
      name: $CALENDAR_NAME
    assert:
      - expr: '.data.absent == true'
        check: nothing is left behind in Entities
```
