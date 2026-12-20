---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the schedule \"{id}\""
---

# Business Action: Open a schedule from the Schedules list

Clicks Schedules in the side navigation, then the schedule's name in the list,
and waits for its page to show the schedule's status.

**Fails when:** the list does not show the schedule, or its page never loads.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: schedules-open
operations:
  - call:
      surface: web
      module: schedules
      verb: openSchedule
    body:
      id: $ID
    assert:
      - expr: '.data.opened == true'
        check: the schedule's page opened
```
