---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the saved automation in the automation list"
---

# Verification: The saved automation is listed

The automation saved in this scenario, under its exact name, appears in
Settings > Automations.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: automations-saved-automation-is-listed
operations:
  - call:
      surface: web
      module: automations
      verb: listed
    assert:
      - expr: '.data.listed == true'
        check: the saved automation appears in the automation list
```
