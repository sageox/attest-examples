---
doc-audience: human
status: validated
aliases:
  verification:
    - "the \"{calendar}\" calendar should have stayed on in Home Assistant as one event ended and the next began"
---

# Verification: The calendar stayed on across the boundary

What the watch saw: the calendar was on throughout, before and after the events met, and is on now.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: calendar-stayed-on
operations:
  - call:
      surface: web
      module: calendar
      verb: stayedOn
    assert:
      - expr: '.data.everOff == false'
        check: the calendar never turned off between the two events
      - expr: '.data.stayedOn == true'
        check: the calendar is on with the second event
```
