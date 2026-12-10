---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} is signed in to Home Assistant OS"
---

# Business Action: Sign in to Home Assistant OS

Pins the scenario to the `supervised` slot, the Home Assistant OS virtual
machine `scripts/haos.sh` runs (with the Supervisor, so apps, storage,
hardware and OS backups exist), and signs in through the real login form with
the owner `scripts/haos.sh` onboarded. The VM has no demo devices.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: sign-in-to-home-assistant-os
operations:
  - call:
      surface: web
      module: home
      verb: use
    body:
      slot: supervised
    assert:
      - expr: '.data.slot == "supervised"'
        check: the scenario runs on the Home Assistant OS machine
  - call:
      surface: web
      module: home
      verb: signIn
    assert:
      - expr: '.data.signedIn == true'
        check: the owner reached the dashboard after signing in to Home Assistant OS
```
