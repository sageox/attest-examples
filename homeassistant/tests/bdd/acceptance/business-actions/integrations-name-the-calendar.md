---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} names the calendar \"{calendar_name}\" and submits again"
---

# Business Action: Name the calendar and submit again

Types the calendar name (plus a per-run tag) into the same form and submits; HA confirms and the person presses Finish.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: integrations-name-the-calendar
operations:
  - call:
      surface: web
      module: integrations
      verb: nameCalendarAndSubmit
    body:
      name: $CALENDAR_NAME
    assert:
      - expr: '.data.finished == true'
        check: the setup finished once the name was given
```
