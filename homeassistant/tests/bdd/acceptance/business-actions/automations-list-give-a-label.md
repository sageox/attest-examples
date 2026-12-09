---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} gives the automation \"{automation}\" the label \"{label}\""
---

# Business Action: Give an automation a label

Rename dialog > Add labels, creating the label, then saves.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automations-list-give-a-label
operations:
  - call:
      surface: web
      module: automations
      verb: labelOrRoom
    body:
      automation: $AUTOMATION
      kind: "label"
      value: $LABEL
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the label on the automation
```
