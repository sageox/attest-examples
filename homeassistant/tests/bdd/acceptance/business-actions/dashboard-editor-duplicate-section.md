---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} duplicates the section \"{heading}\""
---

# Business Action: Duplicate a section

The section's menu, Duplicate.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-editor-duplicate-section
operations:
  - call:
      surface: web
      module: dashboard-editor
      verb: duplicateSection
    body:
      heading: $HEADING
    assert:
      - expr: '.data.duplicated == true'
        check: a copy of the section appeared
```
