---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens Hardware"
---

# Business Action: Open Hardware

Settings > System > Hardware, opened at its address. Waits for the board card,
which only a Home Assistant with the Supervisor (the `supervised` slot) draws.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: hardware-open
operations:
  - call:
      surface: web
      module: hardware
      verb: open
    assert:
      - expr: '.data.opened == true'
        check: the Hardware screen opened
```
