---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has just installed Dokploy"
---

# Business Action: Just installed Dokploy

Pins the scenario to the `onboarding` slot: a never-set-up instance the
scenario holds alone and may register on. The pool recycles it afterwards.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: fixture-just-installed
operations:
  - call:
      surface: web
      module: fixture
      verb: use
    body:
      slot: onboarding
    assert:
      - expr: '.data.slot == "onboarding"'
        check: the scenario holds a never-set-up instance of its own
```
