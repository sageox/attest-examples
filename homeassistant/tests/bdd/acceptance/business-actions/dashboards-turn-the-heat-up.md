---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} turns the \"{climate}\" up a notch"
---

# Business Action: Turn a thermostat up a notch

Opens the thermostat's details from the dashboard that is open and presses
the plus button once. The details dialog sends the new target after a short
pause, so the step waits until the thermostat's card on the page behind shows
it: that card only changes when Home Assistant reports the new target.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboards-turn-the-heat-up
operations:
  - call:
      surface: web
      module: dashboards
      verb: raiseTarget
    body:
      climate: $CLIMATE
    assert:
      - expr: '.data.raised == true'
        check: the thermostat's target went up and Home Assistant reported it
```
