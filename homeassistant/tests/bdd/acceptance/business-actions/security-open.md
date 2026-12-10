---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens Security"
---

# Business Action: Open the Security dashboard

Opens Security from the sidebar's address and waits for its tiles.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: security-open
operations:
  - call:
      surface: web
      module: security
      verb: open
    assert:
      - expr: '.data.opened == true'
        check: the Security dashboard drew its devices
```
