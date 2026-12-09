---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} deletes only next week's occurrence of the event \"{event}\""
---

# Business Action: Delete one occurrence of a weekly event

Calendar > List (7 days) > the next 7 days > the occurrence a week after the first > Delete event > "Only this event".

```yaml runspec=primary
version: 2
source:
  kind: action
  id: calendar-delete-one-occurrence
operations:
  - call:
      surface: web
      module: calendar
      verb: deleteOneOccurrence
    body:
      summary: $EVENT
    assert:
      - expr: '.data.deleted == true'
        check: Home Assistant deleted that occurrence
```
