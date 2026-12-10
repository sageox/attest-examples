---
doc-audience: human
status: validated
aliases:
  primary:
    - "the owner turns the sign-in lockout off again"
---

# Business Action: Turn the sign-in lockout off again

The owner, at this browser: unlimited login attempts again (Home Assistant
restarts and the change is kept), the automation that lifts a ban deleted, and
the Downloader integration removed: the instance is left as the scenario found
it.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: login-turn-lockout-off
operations:
  - call:
      surface: web
      module: login
      verb: turnLockoutOff
    assert:
      - expr: '.data.owner == true'
        check: the owner signed in at this browser
      - expr: '.data.automationDeleted == true'
        check: the automation that lifts a ban was deleted
      - expr: '.data.downloaderRemoved == true'
        check: the Downloader integration was removed
      - expr: '.data.confirmed == true'
        check: the restored settings were kept
      - expr: '.data.unlimited == true'
        check: login attempts are unlimited again
```
