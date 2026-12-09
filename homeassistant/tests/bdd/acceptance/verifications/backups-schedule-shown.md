---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see automatic backups scheduled every day, keeping the latest 3"
---

# Verification: Scheduled every day, keeping 3

The backup settings show Daily, keeping 3 backups.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: backups-schedule-shown
operations:
  - call:
      surface: web
      module: backups
      verb: scheduleShown
    assert:
      - expr: '.data.daily == true'
        check: automatic backups run daily
      - expr: '.data.keepThree == true'
        check: the latest 3 are kept
```
