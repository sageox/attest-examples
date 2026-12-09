---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the \"{device}\" turned on and then turned off, with the times, in its history"
---

# Verification: The details list the recent on and off, with times

Reads the Activity rows in the details' history made since the earlier step: newest first, "Off" above "On", each with its time of day.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: more-info-recent-changes
operations:
  - call:
      surface: web
      module: more-info
      verb: recentChanges
    body:
      device: $DEVICE
    assert:
      - expr: '.data.onThenOff == true'
        check: the history shows the device turned on and then off
      - expr: '.data.timed == true'
        check: each of those rows shows its time
```
