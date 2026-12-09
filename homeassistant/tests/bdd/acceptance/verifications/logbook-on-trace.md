---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the trace of the automation \"{automation_name}\""
---

# Verification: The automation's trace is open

The trace page is open and names the automation.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: logbook-on-trace
operations:
  - call:
      surface: web
      module: logbook
      verb: onTrace
    body:
      automation: $AUTOMATION_NAME
    assert:
      - expr: '.data.onTrace == true'
        check: the trace page is open
      - expr: '.data.titled == true'
        check: the trace is the automation's own
```
