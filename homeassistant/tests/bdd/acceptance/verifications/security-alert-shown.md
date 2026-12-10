---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see an active alerts section showing the \"{device}\" as a {severity}"
---

# Verification: The device is under Active alerts

The Active alerts section appears and shows the device, colored as its severity: amber for a warning, red for an alert.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: security-alert-shown
operations:
  - call:
      surface: web
      module: security
      verb: alertShown
    body:
      device: $DEVICE
      severity: $SEVERITY
    assert:
      - expr: '.data.sectionShown == true'
        check: an Active alerts section appeared
      - expr: '.data.asSeverity == true'
        check: the device is shown there with its severity
```
