---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the name of the board"
---

# Verification: The board is named

The board card names the board and shows its id (on the VM: Generic AArch64,
generic-aarch64).

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: hardware-board-name
operations:
  - call:
      surface: web
      module: hardware
      verb: board
    assert:
      - expr: '.data.name == "Generic AArch64"'
        check: the board card names the board Home Assistant OS runs on
      - expr: '.data.id == "generic-aarch64"'
        check: the board card shows the board's id
```
