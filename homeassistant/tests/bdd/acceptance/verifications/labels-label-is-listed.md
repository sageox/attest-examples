---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the label \"{label_name}\" in the labels list"
---

# Verification: The label is listed

A fresh load of Labels lists the label.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: labels-label-is-listed
operations:
  - call:
      surface: web
      module: labels
      verb: labelListed
    body:
      label: $LABEL_NAME
    assert:
      - expr: '.data.listed == true'
        check: the label shows up in Labels
```
