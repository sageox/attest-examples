---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should no longer see the automation in the automation list"
---

# Verification: The deleted automation is gone

Settings > Automations, freshly loaded, no longer lists the automation deleted in this scenario (with none left, it shows its "Start automating" page instead of a list), and Home Assistant's own states no longer have it.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: automations-deleted-automation-gone
operations:
  - call:
      surface: web
      module: automations
      verb: goneFromList
    assert:
      - expr: '.data.listed == false'
        check: the deleted automation no longer appears in the list
      - expr: '.data.inRecord == false'
        check: Home Assistant no longer has the automation
```
