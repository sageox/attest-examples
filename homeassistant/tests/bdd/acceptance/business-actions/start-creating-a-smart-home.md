---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} starts creating a smart home"
---

# Business Action: Start creating a smart home

Presses "Create my smart home" on the welcome screen, the path for a new
install (the alternative is restoring a backup).

```yaml runspec=primary
version: 2
source:
  kind: action
  id: start-creating-a-smart-home
operations:
  - call:
      surface: web
      module: onboarding
      verb: start
    assert:
      - expr: '.data.started == true'
        check: the account form opened
```
