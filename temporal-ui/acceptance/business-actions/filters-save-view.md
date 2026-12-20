---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} saves the view as \"{name}\""
---

# Business Action: Save the narrowing as a view

Clicks Save as New, names the view, and clicks Save. The UI keeps saved
views in the browser, per namespace.

Save as New is offered only while the narrowing is not already a view. A
narrowing equal to a quick view, such as Running alone, is that view and
cannot be saved under another name.

**Fails when:** Save as New is missing, or the bar does not show the new
view as picked.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: filters-save-view
operations:
  - call:
      surface: web
      module: filters
      verb: saveView
    body:
      name: $NAME
    assert:
      - expr: '.status == "completed"'
        check: the list offered Save as New
      - expr: '.data.saved == true'
        check: the bar shows the new view, picked
```
