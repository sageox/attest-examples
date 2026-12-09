---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see that the automation is gone before restoring the backup"
---

# Verification: The automation is gone before the restore

The automation this scenario saved is no longer in the automation list (an empty list counts) nor among the automations Home Assistant reports.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: backups-automation-gone-before-restore
operations:
  - call:
      surface: web
      module: backups
      verb: automationGone
    assert:
      - expr: '.data.listed == false'
        check: the automation list no longer shows it
      - expr: '.data.inHomeAssistant == false'
        check: Home Assistant no longer has it
```
