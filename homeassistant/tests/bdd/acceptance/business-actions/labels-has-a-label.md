---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a label named \"{label_name}\""
---

# Business Action: A label

Settings > Labels > Create label, with a per-run tag.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: labels-has-a-label
operations:
  - call:
      surface: web
      module: labels
      verb: hasLabel
    body:
      label: $LABEL_NAME
    assert:
      - expr: '.data.created == true'
        check: the label was created
```
