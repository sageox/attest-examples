---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a dashboard named \"{title}\" with a card \"{casey}\" shown only to Casey, a card \"{jordan}\" shown only to Jordan and a card \"{door}\" shown only while the door \"{lock}\" is open"
---

# Business Action: A dashboard with cards for some people and moments

Creates the dashboard with three cards and their visibility conditions, through the Raw configuration editor.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: dashboard-view-with-per-person-cards
operations:
  - call:
      surface: web
      module: dashboard-view
      verb: dashboardWithVisibility
    body:
      title: $TITLE
      casey: $CASEY
      jordan: $JORDAN
      door: $DOOR
      lock: $LOCK
    assert:
      - expr: '.data.ready == true'
        check: the dashboard has the three cards
    exports:
      DASHBOARD_PATH: .data.path
      DASHBOARD_TITLE: .data.title
```
