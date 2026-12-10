---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} renames the section heading \"{from}\" to \"{to}\""
---

# Business Action: Rename a section heading

Opens the heading card, types the new heading, Save.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-editor-rename-section-heading
operations:
  - call:
      surface: web
      module: dashboard-editor
      verb: renameHeading
    body:
      from: $FROM
      to: $TO
    assert:
      - expr: '.data.renamed == true'
        check: the section heading shows its new name
```
