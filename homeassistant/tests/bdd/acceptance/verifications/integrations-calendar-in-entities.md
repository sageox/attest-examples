---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the calendar \"{calendar_name}\" in the entities list"
---

# Verification: The calendar is in Entities

Settings > Entities, searched for the calendar, lists it.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: integrations-calendar-in-entities
operations:
  - call:
      surface: web
      module: integrations
      verb: calendarInEntities
    body:
      name: $CALENDAR_NAME
    assert:
      - expr: '.data.listed == true'
        check: the new calendar is there to use
```
