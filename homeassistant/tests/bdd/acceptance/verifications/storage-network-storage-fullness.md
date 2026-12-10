---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see how full the network storage \"{storage_name}\" is"
---

# Verification: How full the network storage is

The share's row shows a usage bar and "{used} of {total} used"; past 85
percent the bar turns amber as a warning.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: storage-network-storage-fullness
operations:
  - call:
      surface: web
      module: storage
      verb: networkStorageUsage
    body:
      name: $STORAGE_NAME
    assert:
      - expr: '.data.found == true'
        check: the network storage is listed
      - expr: '.data.usageShown == true'
        check: its row says how much of the share is used, out of its size
      - expr: '.data.roundedPercent == 90'
        check: its bar shows the share 90 percent full
      - expr: '.data.warned == true'
        check: the bar warns that the share is nearly full
```
