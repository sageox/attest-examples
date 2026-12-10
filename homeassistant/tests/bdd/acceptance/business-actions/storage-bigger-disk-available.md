---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a bigger disk available"
---

# Business Action: A bigger disk is available

The VM has a blank 64 GiB disk (scripts/haos.sh); Move data disk must offer
it. After a move it holds the data, so it is offered again only after
scripts/haos.sh reset.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: storage-bigger-disk-available
operations:
  - call:
      surface: web
      module: storage
      verb: biggerDiskAvailable
    assert:
      - expr: '.data.available == true'
        check: Move data disk offers the bigger disk (after an earlier move, run scripts/haos.sh reset)
```
