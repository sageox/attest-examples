---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} looks up \"{query}\" in the profile search, and the answer is held back"
---

# Business Action: Look up a profile, answer held back

Arms the gate to hold the lookup for that query, then types it. Done once
the gate holds the real answer: the page is still waiting for it.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: profiles-look-up-held
operations:
  - call:
      surface: web
      module: profiles
      verb: lookUp
    body:
      query: $QUERY
      held: true
    assert:
      - expr: '.data.held == true'
        check: the lookup is held at the gate
```
