---
doc-audience: human
status: validated
aliases:
  verification:
    - "the sidebar item \"{item}\" should still be above \"{other}\" after the reload"
---

# Verification: Still in order after the reload

Reads the order of the sidebar on the page as the reload left it.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: sidebar-still-above-after-reload
operations:
  - call:
      surface: web
      module: sidebar
      verb: itemAbove
    body:
      item: $ITEM
      other: $OTHER
      fresh: false
    assert:
      - expr: '.data.above == true'
        check: the order was kept, not just shown until the next load
```
