---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} has a dashboard named \"{title}\" with a Markdown card that says whether the kitchen light is on and an HTML block holding a script"
---

# Business Action: dashboard-docs-with-status-sentence

Creates the dashboard with a tile for each demo light and a Markdown card whose text uses a template over the kitchen light, followed by an HTML block holding a script.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-docs-with-status-sentence
operations:
  - call:
      surface: web
      module: dashboard-docs
      verb: dashboardFor
    body:
      title: $TITLE
      kind: status-sentence
    assert:
      - expr: '.data.ready == true'
        check: the dashboard with the Markdown card was made
```
