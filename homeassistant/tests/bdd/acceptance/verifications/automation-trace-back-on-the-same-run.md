---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should be back on the same run of the automation's trace"
---

# Verification: Back on the automation's run

The automation's trace shows the same run as before following the link.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: automation-trace-back-on-the-same-run
operations:
  - call:
      surface: web
      module: automations
      verb: backOnAutomationRun
    assert:
      - expr: '.data.sameRun == true'
        check: Home Assistant went back to the automation's same run
```
