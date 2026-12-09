---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the automation still turned off in the automation list after the restart"
---

# Verification: The automation is still off after the restart

The list shows the automation's switch off.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: automations-list-still-off-after-restart
operations:
  - call:
      surface: web
      module: automations
      verb: onOffInList
    assert:
      - expr: '.data.shownOn == false'
        check: the automation stayed off through the restart
```
