---
doc-audience: human
status: validated
aliases:
  verification:
    - "the sidebar item \"{item}\" should still be hidden after the reload"
---

# Verification: Still hidden after the reload

Reads the sidebar on the page as the reload left it.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: sidebar-still-hidden-after-reload
operations:
  - call:
      surface: web
      module: sidebar
      verb: itemHidden
    body:
      item: $ITEM
    assert:
      - expr: '.data.hidden == true'
        check: the hidden item stays hidden after a reload
```
