---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see only the automation \"{automation_name}\" in the automations list"
---

# Verification: Only that automation in the automations list

Reads the filtered automations list: this automation and no other.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: labels-only-automation
operations:
  - call:
      surface: web
      module: labels
      verb: onlyAutomation
    body:
      name: $AUTOMATION_NAME
    assert:
      - expr: '.data.only == true'
        check: the label filter leaves only that automation
```
