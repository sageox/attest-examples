---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} sees {count} {status} workflows counted"
    - "{persona} sees {count} {status} workflow counted"
---

# Verification: The list counts the workflows in one status

Reads the count badge for one status above the table: "3 Running",
"1 Timed Out". A status with no badge counts as zero.

**Fails when:** the badge shows another number, or is missing for a status
the namespace holds.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: list-status-count
operations:
  - call:
      surface: web
      module: list
      verb: counts
    body:
      status: $STATUS
    assert:
      - expr: '.data.settled == true'
        check: the screen settled
      - expr: '.data.count == $COUNT'
        check: the badge for this status to show how many workflows are in it
```
