---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the section \"{section}\" with its background color and its wider card"
---

# Verification: The section shows its color and its wider card

Opens the dashboard fresh and reads the colored layer behind the section and how much of the section's width the card takes.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboard-editor-section-looks
operations:
  - call:
      surface: web
      module: dashboard-editor
      verb: sectionLooks
    body:
      section: $SECTION
    assert:
      - expr: '.data.colored == true'
        check: a half-transparent color is drawn behind the section
      - expr: '.data.wider == true'
        check: the card fills the width of its section
```
