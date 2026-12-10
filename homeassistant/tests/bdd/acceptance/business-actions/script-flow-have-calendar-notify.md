---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} has an automation named \"{automation}\" that keeps the \"{calendar}\" events in a response variable and posts them as a notification titled \"{title}\""
---

# Business Action: Save an automation that posts the calendar events

Saves a YAML automation: Get events into a response variable, then a notification whose text lists the event summaries.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: script-flow-have-calendar-notify
operations:
  - call:
      surface: web
      module: script-flow
      verb: saveCalendarAutomation
    body:
      automation: $AUTOMATION
      calendar: $CALENDAR
      title: $TITLE
      mode: "notify"
    assert:
      - expr: '.data.saved == true'
        check: "the automation was not saved"
```
