---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} is visiting a Home Assistant that nobody has set up yet"
---

# Business Action: Visit a new Home Assistant

Pins the scenario to the `fresh` slot: never onboarded, and never onboarded
by any scenario. Only read-only journeys belong here.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: visit-a-new-home-assistant
operations:
  - call:
      surface: web
      module: home
      verb: use
    body:
      slot: fresh
    assert:
      - expr: '.data.slot == "fresh"'
        check: the scenario runs on the never-set-up instance
```
