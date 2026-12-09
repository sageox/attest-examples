---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the details of the automation \"{automation_name}\""
---

# Verification: The automation's details are open

The details dialog now belongs to the automation made earlier (its title is the automation's name).

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: more-info-automation-details-shown
operations:
  - call:
      surface: web
      module: more-info
      verb: detailsShow
    body:
      kind: automation
      name: $AUTOMATION_NAME
    assert:
      - expr: '.data.shown == true'
        check: the automation's own details opened
```
