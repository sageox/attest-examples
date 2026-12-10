---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} is signed in as a member without admin rights"
---

# Business Action: Signed in as a member

The member Jordan invited (created over the API by `fixture/dokploy.sh`),
signed in through the real sign-in page.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: fixture-signed-in-member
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
      as: member
    assert:
      - expr: '.data.signedIn == true'
        check: the member reached the dashboard after signing in
```
