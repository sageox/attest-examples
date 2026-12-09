---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see only log lines from the integration \"{integration}\", with new lines arriving"
---

# Verification: Only its lines, and new ones

Reads the open log dialog: every record comes from the integration's own loggers, and a new line arrives while it is open (Demo logs once a minute).

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: integrations-only-its-lines
operations:
  - call:
      surface: web
      module: integrations
      verb: onlyItsLines
    body:
      integration: $INTEGRATION
    assert:
      - expr: '.data.someLines == true'
        check: the dialog shows lines
      - expr: '.data.onlyIts == true'
        check: every line is the integration's own
      - expr: '.data.newArrived == true'
        check: a new line arrived while Jordan watched
```
