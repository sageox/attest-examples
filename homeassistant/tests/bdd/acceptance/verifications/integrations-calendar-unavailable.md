---
doc-audience: human
status: validated
aliases:
  verification:
    - "the calendar \"{calendar_name}\" should no longer be available in Home Assistant"
---

# Verification: The calendar is no longer available

Reads Home Assistant's states (REST, read-only): the calendar is gone or unavailable once its integration is disabled.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: integrations-calendar-unavailable
operations:
  - call:
      surface: web
      module: integrations
      verb: calendarAvailability
    body:
      name: $CALENDAR_NAME
      want: gone
    assert:
      - expr: '.data.matches == true'
        check: a disabled integration stops providing its calendar
```
