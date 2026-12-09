---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has just installed Home Assistant and set it up as \"{owner_name}\""
---

# Business Action: A Home Assistant of their own, set up

A never-set-up instance of this scenario's own, onboarded the way a new owner does it: the owner account, the suggested location and country, analytics off, Finish.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: system-general-installed-and-set-up
operations:
  - call:
      surface: web
      module: home
      verb: use
    body:
      slot: onboarding
    assert:
      - expr: '.data.slot == "onboarding"'
        check: the scenario holds a never-set-up instance of its own
  - call:
      surface: web
      module: home
      verb: open
    assert:
      - expr: '.data.opened == true'
        check: Home Assistant answered at its address
  - call:
      surface: web
      module: onboarding
      verb: start
    assert:
      - expr: '.data.started == true'
        check: the account form opened
  - call:
      surface: web
      module: onboarding
      verb: createOwner
    body:
      name: $OWNER_NAME
    assert:
      - expr: '.data.created == true'
        check: Home Assistant accepted the new owner account
  - call:
      surface: web
      module: onboarding
      verb: confirmLocation
    assert:
      - expr: '.data.confirmed == true'
        check: the wizard moved on to the country question
  - call:
      surface: web
      module: onboarding
      verb: confirmCountry
    assert:
      - expr: '.data.countryChosen == true'
        check: Home Assistant suggested a country to keep
  - call:
      surface: web
      module: onboarding
      verb: keepAnalyticsOff
    assert:
      - expr: '.data.allOff == true'
        check: every analytics switch was off by default
  - call:
      surface: web
      module: onboarding
      verb: finish
    assert:
      - expr: '.data.finished == true'
        check: finishing onboarding opened the dashboard
```
