---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} leaves History and comes back"
---

# Business Action: Leave History and come back

Opens the Overview, then History again at its plain address (no link carrying the sources).

```yaml runspec=primary
version: 2
source:
  kind: action
  id: history-leave-and-come-back
operations:
  - call:
      surface: web
      module: history
      verb: leaveAndComeBack
    assert:
      - expr: '.data.back == true'
        check: History opened again
```
