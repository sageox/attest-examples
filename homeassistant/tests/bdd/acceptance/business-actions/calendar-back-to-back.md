---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} creates the back-to-back events \"{first}\" and \"{second}\" in the calendar \"{calendar}\", meeting a few minutes from now"
---

# Business Action: Two events that meet a few minutes from now

From Calendar > Add event, twice (both tagged per run): the first runs from the top of this hour (the editor's proposal) until the moment they meet, a few minutes from now; the second from that moment for 15 minutes. Times are typed in Home Assistant's time zone.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: calendar-back-to-back
operations:
  - call:
      surface: web
      module: calendar
      verb: backToBack
    body:
      first: $FIRST
      second: $SECOND
      calendar: $CALENDAR
    assert:
      - expr: '.data.added == true'
        check: both events were added
```
