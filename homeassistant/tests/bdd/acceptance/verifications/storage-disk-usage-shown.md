---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see how much of the disk is used and by what"
---

# Verification: How the disk is used

The disk chart says how much of the disk is used ("6 GB of 30.8 GB used") and
its legend names what uses it next to the free space.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: storage-disk-usage-shown
operations:
  - call:
      surface: web
      module: storage
      verb: diskUsage
    assert:
      - expr: '.data.usedShown == true'
        check: the owner sees how much of the disk is used, out of its size
      - expr: '.data.byWhat == true'
        check: the owner sees what uses the disk, not only that it is used
```
