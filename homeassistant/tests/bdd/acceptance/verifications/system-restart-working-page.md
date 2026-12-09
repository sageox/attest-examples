---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should be back on a working Home Assistant page without an \"Unable to connect to Home Assistant\" error"
---

# Verification: Back on a working page

The app is drawn and connected to a running Home Assistant, and its "Unable to connect to Home Assistant." screen never appeared during the restart.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: system-restart-working-page
operations:
  - call:
      surface: web
      module: system-restart
      verb: workingPage
    assert:
      - expr: '.data.usable == true'
        check: the page works again
      - expr: '.data.initErrorEver == false'
        check: the "Unable to connect to Home Assistant." screen never appeared
```
