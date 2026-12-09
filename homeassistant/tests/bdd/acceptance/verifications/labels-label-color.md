---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the label \"{label_name}\" in {color} in the labels list"
---

# Verification: The label shows its color

A fresh load of Labels paints the label's swatch in the named color.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: labels-label-color
operations:
  - call:
      surface: web
      module: labels
      verb: labelColor
    body:
      label: $LABEL_NAME
      color: $COLOR
    assert:
      - expr: '.data.listed == true'
        check: the label is listed
      - expr: '.data.matches == true'
        check: the label shows the color the owner chose
```
