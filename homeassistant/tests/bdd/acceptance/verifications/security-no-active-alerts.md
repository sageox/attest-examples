---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see no active alerts"
---

# Verification: No active alerts

The Security page on screen shows no Active alerts section.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: security-no-active-alerts
operations:
  - call:
      surface: web
      module: security
      verb: activeAlerts
    assert:
      - expr: '.data.sectionShown == false'
        check: the Security page shows no active alerts while nothing is alarming
```
