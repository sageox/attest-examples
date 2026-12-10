---
doc-audience: human
status: validated
aliases:
  verification:
    - "the schedule \"{helper}\" should still show the block starting at {at} after {persona} reloads the page"
---

# Verification: The block is where it was moved after a reload

Opens the schedule's settings in a fresh page load and reads where its one block starts, by its position on the grid.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: helpers-block-still-there
operations:
  - call:
      surface: web
      module: helpers
      verb: blockStart
    body:
      helper: $HELPER
      at: $AT
    assert:
      - expr: '.data.startsThere == true'
        check: the block still starts at the time it was moved to
```
