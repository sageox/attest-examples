---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the entry for the \"{device}\" in Activity"
---

# Business Action: Open what happened to a device

Opens Activity and presses this run's newest row about the device: the what-happened dialog.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: logbook-open-entry
operations:
  - call:
      surface: web
      module: logbook
      verb: openEntry
    body:
      device: $DEVICE
    assert:
      - expr: '.data.opened == true'
        check: what happened opened
```
