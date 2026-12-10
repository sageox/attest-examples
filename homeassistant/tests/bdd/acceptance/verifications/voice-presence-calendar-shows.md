---
doc-audience: human
status: validated
aliases:
  verification:
    - "the calendar \"{name}\" should show \"{shown}\" and leave out \"{left_out}\""
---

# Verification: The imported calendar shows only the normal event

The imported calendar shows only the normal event. Built for the docs scenarios in voice-presence.docs.feature.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: voice-presence-calendar-shows
operations:
  - call:
      surface: web
      module: voice-presence
      verb: calendarShows
    body:
      name: $NAME
      shown: $SHOWN
      left_out: $LEFT_OUT
    assert:
      - expr: '.data.shown == true'
        check: the normal event is on the calendar
      - expr: '.data.leftOut == true'
        check: the canceled event is on the calendar although it was canceled
```
