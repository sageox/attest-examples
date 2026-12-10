---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} has an alert \"{alert}\" in configuration.yaml that repeats every six seconds while the toggle \"{helper}\" is on"
---

# Business Action: An alert in configuration.yaml

configuration.yaml gets a "Garage door" toggle and an alert that notifies
while it is on, repeating every 0.1 minutes, with a done message (through
Downloader). Alerts load only at startup, so Home Assistant restarts. A
dashboard (per run) then shows the toggle and the alert with their switches.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: config-access-have-garage-alert
operations:
  - call:
      surface: web
      module: config-access
      verb: haveGarageAlert
    assert:
      - expr: '.data.placed == true'
        check: configuration.yaml was written with the alert
      - expr: '.data.restarted == true'
        check: Home Assistant restarted and came back
      - expr: '.data.alertLoaded == true'
        check: Home Assistant loaded the alert
```
