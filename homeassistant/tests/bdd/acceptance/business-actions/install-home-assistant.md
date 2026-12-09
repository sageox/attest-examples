---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has just installed Home Assistant"
---

# Business Action: Install Home Assistant

Pins the scenario to the `onboarding` slot: a never-onboarded instance the
scenario holds alone and may set up. The pool recycles it afterwards, so any
number of onboarding journeys can run in one suite run.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: install-home-assistant
operations:
  - call:
      surface: web
      module: home
      verb: use
    body:
      slot: onboarding
    assert:
      - expr: '.data.slot == "onboarding"'
        check: the scenario runs on the instance reserved for onboarding
```
