---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should get a file listing the entries for the \"{device}\" with their times and no duplicates"
---

# Verification: The file lists the entries with their times

Reads the file Activity handed the download (recorded as the page made it; see watchBlobs in drivers/web/history.ts): this run's two changes to the switch, on then off, each with its time, and no row in the file twice.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: logbook-exported-entries
operations:
  - call:
      surface: web
      module: logbook
      verb: exportedEntries
    body:
      device: $DEVICE
    assert:
      - expr: '.data.found == true'
        check: Activity handed the browser a file with its columns
      - expr: '.data.onThenOff == true'
        check: the file lists the switch going on and then off
      - expr: '.data.timed == true'
        check: each of those entries has its time
      - expr: '.data.noDuplicates == true'
        check: no entry appears twice in the file
```
