---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has set up the integration \"{integration}\" with the calendar name \"{calendar_name}\""
---

# Business Action: A Local calendar entry of its own

Adds Local calendar through Add integration with the calendar name plus a per-run tag, so this scenario disables and deletes only its own entry.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: integrations-has-a-local-calendar
operations:
  - call:
      surface: web
      module: integrations
      verb: hasCalendar
    body:
      name: $CALENDAR_NAME
    assert:
      - expr: '.data.added == true'
        check: the entry to work with exists
```
