---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has an automation named \"{automation_name}\" carrying the label \"{label_name}\""
---

# Business Action: An automation with a label

Saved from YAML (it does nothing when run, per-run name), then labeled from the automation's own entity settings.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: labels-automation-with-a-label
operations:
  - call:
      surface: web
      module: labels
      verb: automationWithLabel
    body:
      name: $AUTOMATION_NAME
      label: $LABEL_NAME
    assert:
      - expr: '.data.saved == true'
        check: the automation was saved
      - expr: '.data.labeled == true'
        check: the automation carries the label
```
