---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} sees {count} workflows in all"
---

# Verification: The list counts every workflow

Reads the count in the list's heading, once the list has every answer it
asked for.

**Fails when:** the heading counts more or fewer runs than the namespace holds.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: list-total
operations:
  - call:
      surface: web
      module: list
      verb: counts
    body:
      status: ""
    assert:
      - expr: '.data.settled == true'
        check: the screen settled
      - expr: '.data.total == $COUNT'
        check: the heading to count every run in the namespace
```
