---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the readings that would be deleted before anything is deleted"
---

# Verification: The readings that would be deleted, shown first

The delete-range dialog draws the readings in the range, the 300 °C among
them, and still offers Delete: nothing is gone yet.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: tools-data-readings-to-delete
operations:
  - call:
      surface: web
      module: tools-data
      verb: readingsToDelete
    assert:
      - expr: '.data.hasReadings == true'
        check: the dialog shows the readings in the range
      - expr: '.data.spike == true'
        check: the bad 300 °C reading is among them
      - expr: '.data.deleteOffered == true'
        check: nothing is deleted until Delete is pressed
```
