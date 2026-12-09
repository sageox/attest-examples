---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} converts the automatic section to a manual one"
---

# Business Action: dashboard-docs-convert-section

Edit mode, the automatic section's menu, Convert to manual, confirm.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-docs-convert-section
operations:
  - call:
      surface: web
      module: dashboard-docs
      verb: convertSectionToManual
    assert:
      - expr: '.data.converted == true'
        check: the section is manual now
```
