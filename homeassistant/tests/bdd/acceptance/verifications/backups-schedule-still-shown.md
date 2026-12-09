---
doc-audience: human
status: validated
aliases:
  verification:
    - "the automatic backup schedule should still be every day, keeping the latest 3, after the reload"
---

# Verification: Still every day, keeping 3, after a reload

Reads the reloaded settings in place.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: backups-schedule-still-shown
operations:
  - call:
      surface: web
      module: backups
      verb: scheduleShown
    body:
      inPlace: "yes"
    assert:
      - expr: '.data.daily == true'
        check: automatic backups still run daily
      - expr: '.data.keepThree == true'
        check: the latest 3 are still kept
```
