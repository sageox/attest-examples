---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} reopens the dashboard in YAML"
---

# Business Action: Reopen the dashboard in YAML

Loads the dashboard afresh, edits it, and opens the Raw configuration editor again.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-editor-reopen-in-yaml
operations:
  - call:
      surface: web
      module: dashboard-editor
      verb: openYaml
    body:
      fresh: true
    assert:
      - expr: '.data.yaml == true'
        check: the dashboard opened as YAML again
```
