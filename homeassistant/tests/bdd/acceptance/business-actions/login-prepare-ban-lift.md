---
doc-audience: human
status: validated
aliases:
  fast:
    - "the owner has prepared a way to lift a sign-in ban"
---

# Business Action: A way back from a sign-in ban, prepared beforehand

Home Assistant bans the address failed sign-ins come from, and every browser
in this suite shares one address, so a ban shuts out the whole instance.
Before anyone is banned the owner, at the same
browser (a @restart scenario has one), sets up the Downloader integration and
an automation that, 90 seconds after a ban, saves an empty ip_bans.yaml from
the corpus and restarts Home Assistant. It lifts the ban even if the scenario
stops early.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: login-prepare-ban-lift
operations:
  - call:
      surface: web
      module: login
      verb: prepareLockoutLift
    assert:
      - expr: '.data.owner == true'
        check: the owner signed in at this browser
      - expr: '.data.downloader == true'
        check: the Downloader integration was set up
      - expr: '.data.saved == true'
        check: the automation that lifts a ban was saved
```
