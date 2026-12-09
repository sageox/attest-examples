---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the pasted automation in the automation list"
---

# Verification: Pasted automation is listed

The automation saved in this scenario, under its exact pasted name, appears
in Settings > Automations.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: pasted-automation-is-listed
operations:
  - call:
      surface: web
      module: automations
      verb: listed
    assert:
      - expr: '.data.listed == true'
        check: the pasted automation appears in the automation list
```
