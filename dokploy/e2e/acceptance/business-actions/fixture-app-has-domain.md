---
doc-audience: human
status: draft
aliases:
  fast:
    - "the app \"{service}\" has the domain \"{host}\""
---

# Business Action: The app already answers on its domain

The precondition, proven rather than assumed: the app answers on the domain
through the instance's Traefik before anything happens. Only the probe's
seeded `probe.demo.test` is set up by the fixture.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: fixture-app-has-domain
operations:
  - call:
      surface: web
      module: probe
      verb: answers
    body:
      service: $SERVICE
      host: $HOST
    assert:
      - expr: '.data.answers == true'
        check: the app answers on that domain before the scenario starts
```
