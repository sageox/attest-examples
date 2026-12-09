---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the bigger disk's space in Storage"
---

# Verification: The data is on the bigger disk

The disk chart's total grew from the old disk's size to the bigger disk's.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: storage-data-on-bigger-disk
operations:
  - call:
      surface: web
      module: storage
      verb: dataOnBiggerDisk
    assert:
      - expr: '.data.bigger == true'
        check: Storage now shows the bigger disk holding the data
```
