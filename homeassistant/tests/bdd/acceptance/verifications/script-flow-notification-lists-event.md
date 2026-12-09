---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the notification \"{title}\" lists the event of the \"{calendar}\""
---

# Verification: The notification carries the calendar's event

The notification drawer holds the notification and its text contains the event summary the calendar reports.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: script-flow-notification-lists-event
operations:
  - call:
      surface: web
      module: script-flow
      verb: notificationLists
    body:
      title: $TITLE
      calendar: $CALENDAR
    assert:
      - expr: '.data.shown == true'
        check: "the notification is missing or does not carry the event summary from the response variable"
```
