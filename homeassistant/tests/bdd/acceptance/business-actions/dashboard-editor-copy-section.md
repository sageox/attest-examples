---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} copies the section \"{heading}\" and pastes it into the view \"{view}\" of the dashboard \"{target}\""
---

# Business Action: Copy a section to another dashboard

The section's menu, Copy; then on the other dashboard, Create section, Paste section (2026.11).

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-editor-copy-section
operations:
  - call:
      surface: web
      module: dashboard-editor
      verb: copySectionTo
    body:
      heading: $HEADING
      target: $TARGET
      view: $VIEW
    assert:
      - expr: '.data.pasted == true'
        check: the copied section appeared on the other dashboard
```
