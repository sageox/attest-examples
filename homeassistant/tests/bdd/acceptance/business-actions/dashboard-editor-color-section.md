---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} gives the section \"{section}\" a half-transparent background color"
---

# Business Action: Give a section a background color

The section's menu > Edit > Appearance: turns on the background, picks a color, sets the opacity to 50 % and saves.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-editor-color-section
operations:
  - call:
      surface: web
      module: dashboard-editor
      verb: colorSection
    body:
      section: $SECTION
    assert:
      - expr: '.data.saved == true'
        check: the section was saved with its background
```
