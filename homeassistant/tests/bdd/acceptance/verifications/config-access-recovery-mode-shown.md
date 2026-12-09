---
doc-audience: human
status: draft
aliases:
  verification:
    - "{persona} should see that Home Assistant started in recovery mode"
---

# Verification: Recovery mode on the dashboard

The dashboard shows "Recovery mode activated", and Home Assistant reports
it runs in recovery mode.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: config-access-recovery-mode-shown
operations:
  - call:
      surface: web
      module: config-access
      verb: recoveryModeShown
    assert:
      - expr: '.data.card == true'
        check: "the dashboard shows the \"Recovery mode activated\" card"
      - expr: '.data.recoveryMode == true'
        check: "Home Assistant runs in recovery mode"
```
