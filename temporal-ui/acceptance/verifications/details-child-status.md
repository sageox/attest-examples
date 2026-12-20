---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} sees the child workflow \"{id}\" as {status}"
---

# Verification: A child's status, as its parent's page shows it

Reads the child's node in the family tree on the parent's Relationships
tab ("Workflow order-2001: Completed"), without leaving the parent.

**Fails when:** the child is not in the tree below the parent, or shows
another status.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: details-child-status
operations:
  - call:
      surface: web
      module: details
      verb: children
    body:
      child: $ID
    assert:
      - expr: '.data.settled == true'
        check: the screen settled
      - expr: '.data.childStatus == $STATUS'
        check: the parent's tree to show the child in this status
```
