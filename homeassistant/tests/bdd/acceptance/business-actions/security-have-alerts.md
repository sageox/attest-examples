---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has set the \"{alert_device}\" as an alert and the \"{warning_device}\" as a warning on Security"
---

# Business Action: Alerts set on the Security page

Edit security and safety page > Alerts > Add entity, for each device not listed yet, then Save. Home Assistant files a water sensor as an alert and a lock as a warning; the step checks it did.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: security-have-alerts
operations:
  - call:
      surface: web
      module: security
      verb: setAlerts
    body:
      alert: $ALERT_DEVICE
      warning: $WARNING_DEVICE
    assert:
      - expr: '.data.alertIsAlert == true'
        check: the first device is listed as an alert
      - expr: '.data.warningIsWarning == true'
        check: the second device is listed as a warning
```
