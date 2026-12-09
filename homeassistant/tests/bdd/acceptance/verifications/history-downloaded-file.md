---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should get a file with the history of \"{sensor}\" for the past day"
---

# Verification: The file holds the sensor's history

Reads the file History handed the download (recorded as the page made it; see watchBlobs in drivers/web/history.ts for why not from the download folder): History's columns (entity, state, when), every row about the sensor, none from before the day shown.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: history-downloaded-file
operations:
  - call:
      surface: web
      module: history
      verb: downloadedHistory
    body:
      sensor: $SENSOR
    assert:
      - expr: '.data.found == true'
        check: History handed the browser a file with its columns
      - expr: '.data.onlyThisSensor == true'
        check: the file lists the sensor's states and nothing else
      - expr: '.data.inPeriod == true'
        check: every row falls in the day shown
```
