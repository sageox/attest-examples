---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} has an automation named \"{automation}\" that asks the \"{calendar}\" for the next day's events without a response variable"
---

# Business Action: Save an automation that asks a calendar for events and keeps nothing

Saves a YAML automation with a Get events action that has no response variable.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: script-flow-have-calendar-plain
operations:
  - call:
      surface: web
      module: script-flow
      verb: saveCalendarAutomation
    body:
      automation: $AUTOMATION
      calendar: $CALENDAR
      mode: "plain"
    assert:
      - expr: '.data.saved == true'
        check: "the automation was not saved"
```
