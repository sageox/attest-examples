---
doc-audience: human
status: validated
aliases:
  verification:
    - "the automations list should still show only the automation \"{automation_name}\" for the label \"{label_name}\""
---

# Verification: The automations list kept its label filter

Reads the filter pane and the rows after coming back: the label is still applied and only the automation is listed.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: labels-automations-still-filtered
operations:
  - call:
      surface: web
      module: labels
      verb: automationsStillByLabel
    body:
      name: $AUTOMATION_NAME
      label: $LABEL_NAME
    assert:
      - expr: '.data.filtered == true'
        check: the label filter is still applied
      - expr: '.data.only == true'
        check: only that automation is listed
```
