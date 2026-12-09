---
doc-audience: human
status: validated
aliases:
  verification:
    - "the calendar \"{calendar_name}\" should be available again in Home Assistant"
---

# Verification: The calendar is available again

Reads Home Assistant's states (REST, read-only): the calendar is live again.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: integrations-calendar-available
operations:
  - call:
      surface: web
      module: integrations
      verb: calendarAvailability
    body:
      name: $CALENDAR_NAME
      want: available
    assert:
      - expr: '.data.matches == true'
        check: re-enabling brings the calendar back
```
