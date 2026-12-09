---
doc-audience: human
status: draft
aliases:
  verification:
    - "the logs read in recovery mode should have said what went wrong"
---

# Verification: The logs said what went wrong

What recovery mode's card and Settings > System > Logs showed, as noted
then: the error that made Home Assistant start in recovery mode. Recovery mode's card
says "Take a look at the error log to see what went wrong".

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: config-access-recovery-logs-named-problem
operations:
  - call:
      surface: web
      module: config-access
      verb: recoveryLogsNamedProblem
    assert:
      - expr: '.data.namesProblem == true'
        check: "the logs shown in recovery mode named what went wrong"
```
