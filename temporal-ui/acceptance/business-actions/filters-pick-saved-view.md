---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} picks the saved view \"{name}\""
---

# Business Action: Pick a saved view

Opens the Saved Views menu and picks the view by its name. Then waits
until the list has every answer for it.

**Fails when:** the menu has no view by that name, or the bar does not show
it as picked.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: filters-pick-saved-view
operations:
  - call:
      surface: web
      module: filters
      verb: pickSavedView
    body:
      name: $NAME
    assert:
      - expr: '.status == "completed"'
        check: the Saved Views menu offered a view by that name
      - expr: '.data.picked == true'
        check: the bar shows the saved view as picked
```
