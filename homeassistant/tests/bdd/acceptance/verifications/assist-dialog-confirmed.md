---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see Assist confirm it turned it on"
---

# Verification: Assist confirms it turned the device on

Assist's last answer is a confirmation, not an error, and says it turned
something on ("Turned on the fan").

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: assist-dialog-confirmed
operations:
  - call:
      surface: web
      module: assist-dialog
      verb: confirmed
    assert:
      - expr: '.data.refused == false'
        check: Assist did not refuse the request
      - expr: '.data.saysTurnedOn == true'
        check: Assist said it turned the device on
```
