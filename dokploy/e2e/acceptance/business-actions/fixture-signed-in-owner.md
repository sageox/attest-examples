---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} is signed in to a Dokploy with a demo project"
---

# Business Action: Signed in as the owner

Pins the scenario to a `ready` instance (first admin and demo project created
over the API by `fixture/dokploy.sh`) and signs in through Dokploy's own
sign-in page with the per-run owner credentials.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: fixture-signed-in-owner
operations:
  - call:
      surface: web
      module: fixture
      verb: use
    body:
      slot: ready
    assert:
      - expr: '.data.slot == "ready"'
        check: the scenario runs on a set-up instance
  - call:
      surface: web
      module: fixture
      verb: signIn
    body:
      as: owner
    assert:
      - expr: '.data.signedIn == true'
        check: the owner reached the dashboard after signing in
```
