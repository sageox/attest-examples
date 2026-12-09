---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should not see the label \"{label_name}\" in the labels list"
---

# Verification: The label is gone

A fresh load of Labels no longer lists the label.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: labels-label-is-gone
operations:
  - call:
      surface: web
      module: labels
      verb: labelNotListed
    body:
      label: $LABEL_NAME
    assert:
      - expr: '.data.absent == true'
        check: a deleted label is gone from Labels
```
