---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} picks the quick view \"{name}\""
---

# Business Action: Pick a quick view

Clicks one of the views above the table by the name it shows: "All",
"Failures", "Running", "Parent", "Scheduled", "Today", "Last 1h". Then
waits until the list has every answer for it.

A view already picked is left as it is, since clicking it again takes it off.

**Fails when:** no view shows that name, or the view never shows as picked.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: filters-pick-quick-view
operations:
  - call:
      surface: web
      module: filters
      verb: pickView
    body:
      name: $NAME
    assert:
      - expr: '.status == "completed"'
        check: the bar showed a view by that name
      - expr: '.data.picked == true'
        check: the view shows as picked
```
