---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} sees \"{id}\" started the child workflows \"{ids}\""
---

# Verification: A workflow's page shows the children it started

Opens the Relationships tab and reads the family tree: the workflows drawn
below this one. `ids` names them comma-separated, in any order.

**Fails when:** a child is missing from the tree, or one not named is drawn.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: details-children
operations:
  - call:
      surface: web
      module: details
      verb: children
    body:
      expected: $IDS
    assert:
      - expr: '.data.settled == true'
        check: the screen settled
      - expr: '.data.workflow == $ID'
        check: the page is this workflow's
      - expr: '.data.children == $IDS'
        check: the tree to show exactly these children
```
