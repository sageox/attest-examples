---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the board's CPU and memory use"
---

# Verification: The board's processor and memory use

The Processor and Memory cards show live readings (a percentage, and used of
total memory), not the dash HA draws before the first reading.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: hardware-board-load
operations:
  - call:
      surface: web
      module: hardware
      verb: load
    assert:
      - expr: '.data.live == true'
        check: the owner sees how hard the board is working, as processor percent and memory used of total
```
