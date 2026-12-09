---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the automation \"{automation_name}\" listed as related"
---

# Verification: The automation is listed as related

In the Related view, the automation made earlier is listed under Automations.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: more-info-automation-listed-as-related
operations:
  - call:
      surface: web
      module: more-info
      verb: relatedListed
    body:
      kind: automation
      name: $AUTOMATION_NAME
    assert:
      - expr: '.data.listed == true'
        check: the automation is listed under Automations
```
