---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} selects the entries for the \"{device}\" in Activity with the mouse"
---

# Business Action: Select Activity rows with the mouse

A real mouse drag from the day's header to the end of this run's oldest row about the device. The browser's selection is what Ctrl+C copies; the session keyboard cannot press Control, so the selection is read instead of the clipboard.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: logbook-select-rows
operations:
  - call:
      surface: web
      module: logbook
      verb: selectRows
    body:
      device: $DEVICE
    assert:
      - expr: '.data.enoughRows == true'
        check: this run's rows are listed to select
```
