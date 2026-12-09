---
doc-audience: human
status: draft
aliases:
  verification:
    - "{persona} should get no more \"{message}\" notifications"
---

# Verification: The acknowledged alert stays quiet

Watches the notifications for three repeat periods after the alert was
acknowledged: nothing new arrives.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: config-access-alert-quiet
operations:
  - call:
      surface: web
      module: config-access
      verb: alertQuiet
    assert:
      - expr: '.data.quiet == true'
        check: no notification arrived after the alert was acknowledged
```
