---
doc-audience: human
status: draft
aliases:
  primary:
    - "Casey signs in from their own browser"
---

# Business Action: Casey signs in from their own browser

Casey, the member Jordan invited (created by `fixture/dokploy.sh`), signs in
through the real sign-in page in a browser of their own, on the same instance
as Jordan.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: team-casey-signs-in
operations:
  - call:
      surface: web
      module: fixture
      verb: use
    body:
      slot: ready
    assert:
      - expr: '.data.slot == "ready"'
        check: Casey is on the same set-up instance as Jordan
  - call:
      surface: web
      module: fixture
      verb: signIn
    body:
      as: member
    assert:
      - expr: '.data.signedIn == true'
        check: Casey reached the dashboard after signing in
```
