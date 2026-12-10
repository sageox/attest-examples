---
doc-audience: human
status: validated
aliases:
  fast:
    - "Home Assistant locks out a client after {attempts} failed sign-in attempts"
---

# Business Action: Home Assistant locks out a client after failed sign-ins

Settings > System > Network > HTTP server > IP banning: banning on, a limit
instead of unlimited login attempts. Saving restarts Home Assistant, which
then asks to keep the new settings: kept. The owner does it at this browser,
then signs out. Tag the scenario @restart.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: login-lockout-after-failed-attempts
operations:
  - call:
      surface: web
      module: login
      verb: setLockoutThreshold
    body:
      attempts: $ATTEMPTS
    assert:
      - expr: '.data.owner == true'
        check: the owner signed in at this browser
      - expr: '.data.restarted == true'
        check: Home Assistant restarted with the new settings
      - expr: '.data.confirmed == true'
        check: the new settings were kept
      - expr: '.data.enabled == true'
        check: IP banning is on, with a limit on failed sign-ins
      - expr: '.data.limitKept == true'
        check: the limit is the number of attempts asked for
      - expr: '.data.signedOut == true'
        check: the owner signed out, leaving the sign-in page
```
