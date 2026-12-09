---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} switches \"{row}\" {to} on the garage dashboard"
---

# Business Action: Switch a row on the garage dashboard

Presses the switch of the row with that name on the scenario's garage
dashboard, then waits for Home Assistant to report the new state. For the
alert, switching it off is how Home Assistant acknowledges it.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: config-access-flip-garage-row
operations:
  - call:
      surface: web
      module: config-access
      verb: flipGarageRow
    body:
      row: $ROW
      to: $TO
    assert:
      - expr: '.data.flipped == true'
        check: Home Assistant took the new state
```
