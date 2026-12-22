---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} goes back in the browser"
---

# Business Action: Go back in the browser

Steps back once in the browser's history, as the Back button does.
Attest 0.5.2 has no Back action, so the driver asks the page's history to
go back. The Web UI sees the same history change either way.

**Fails when:** the address does not change.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: filters-go-back
operations:
  - call:
      surface: web
      module: filters
      verb: back
    assert:
      - expr: '.data.wentBack == true'
        check: the browser went back to the previous address
```
