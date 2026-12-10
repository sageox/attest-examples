---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the event \"{event}\" that day"
---

# Verification: The day draws the event

The Day view on screen draws the event.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: calendar-day-shows
operations:
  - call:
      surface: web
      module: calendar
      verb: dayShows
    body:
      summary: $EVENT
    assert:
      - expr: '.data.shows == true'
        check: the event is on that day
```
