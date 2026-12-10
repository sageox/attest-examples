---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} is visiting a Dokploy that nobody has set up yet"
---

# Business Action: Visit a Dokploy nobody has set up

Pins the scenario to the `fresh` slot: an instance nobody has registered on.
Read-only; a scenario must never create the first admin here.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: fixture-visiting-fresh
operations:
  - call:
      surface: web
      module: fixture
      verb: use
    body:
      slot: fresh
    assert:
      - expr: '.data.slot == "fresh"'
        check: the scenario runs on the never-set-up instance
```
