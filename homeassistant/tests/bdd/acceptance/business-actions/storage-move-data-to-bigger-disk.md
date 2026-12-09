---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} moves the data to the bigger disk"
---

# Business Action: Move the data to the bigger disk

Storage > Move data disk > the bigger disk > Move. Home Assistant OS copies
the data and reboots the whole machine; passes once the frontend is back on a
running Home Assistant.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: storage-move-data-to-bigger-disk
operations:
  - call:
      surface: web
      module: storage
      verb: moveDataToBiggerDisk
    assert:
      - expr: '.data.wentAway == true'
        check: Home Assistant OS restarted to move the data
      - expr: '.data.cameBack == true'
        check: Home Assistant came back after the move
```
