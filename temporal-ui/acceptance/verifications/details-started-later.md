---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} sees \"{id}\" started {hours} hours later on the clock than in UTC"
---

# Verification: A start time moves with the time zone chosen

Reads "Start" on the workflow's page again and counts how many hours the
clock moved since the start noted in UTC. Then picks UTC again, so later
scenarios in the same browser read times as they expect.

**Fails when:** the clock moved by another amount, or not at all.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: details-started-later
operations:
  - call:
      surface: web
      module: details
      verb: startedLater
    body:
      id: $ID
    assert:
      - expr: '.data.settled == true'
        check: the screen settled
      - expr: '.data.id == $ID'
        check: the page is this workflow's
      - expr: '.data.hoursLater == $HOURS'
        check: the start to show this many hours later on the clock
```
