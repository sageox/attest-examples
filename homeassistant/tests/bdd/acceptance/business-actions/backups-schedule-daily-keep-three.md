---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} sets automatic backups to run every day and keep the latest 3"
---

# Business Action: Automatic backups every day, keeping 3

Backups > settings: schedule Daily, retention 3 backups. On an instance where backups were never set up, Home Assistant first asks the owner to set them up; the step completes that with its Recommended setup (daily, keep 3, encrypted), as the owner would.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: backups-schedule-daily-keep-three
operations:
  - call:
      surface: web
      module: backups
      verb: scheduleDailyKeepThree
    assert:
      - expr: '.data.set == true'
        check: the settings show daily, keeping 3
```
