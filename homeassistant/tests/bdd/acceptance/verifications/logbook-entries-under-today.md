---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the entries for the \"{device}\" grouped under Today"
---

# Verification: The rows sit under Today

Finds this run's Activity rows about the device and reads the day header above them: "Today · <date>".

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: logbook-entries-under-today
operations:
  - call:
      surface: web
      module: logbook
      verb: underToday
    body:
      device: $DEVICE
    assert:
      - expr: '.data.underToday == true'
        check: both rows are grouped under Today
```
