---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} is signed in to a Home Assistant with demo devices"
---

# Business Action: Sign in as the owner

Pins the scenario to the `ready` slot (onboarded over REST, demo devices
loaded) and signs in through the real login form with the per-run owner
credentials `scripts/ha.sh` generated.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: sign-in-as-owner
operations:
  - call:
      surface: web
      module: home
      verb: use
    body:
      slot: ready
    assert:
      - expr: '.data.slot == "ready"'
        check: the scenario runs on the set-up instance
  - call:
      surface: web
      module: home
      verb: signIn
    assert:
      - expr: '.data.signedIn == true'
        check: the owner reached the dashboard after signing in
```
