---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens that entry"
---

# Business Action: Open that entry

Opens the entry for Casey's call on the fan.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: tools-data-open-that-entry
operations:
  - call:
      surface: web
      module: tools-data
      verb: openEntry
    body:
      fan: "Percentage Limited Fan"
      person: "Casey Example"
    assert:
      - expr: '.data.opened == true'
        check: the entry opened
```
