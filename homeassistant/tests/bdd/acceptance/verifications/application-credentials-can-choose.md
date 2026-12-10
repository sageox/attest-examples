---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should be able to choose the credentials \"{name}\""
---

# Verification: The credentials can be chosen

In the setup just started: the credentials are offered by name and, once chosen, the sign-in Home Assistant opens is this app's own (its link carries the app's client ID). With only this app registered, Home Assistant uses it without asking. The setup is then closed unanswered.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: application-credentials-can-choose
operations:
  - call:
      surface: web
      module: application-credentials
      verb: canChoose
    body:
      name: $NAME
    assert:
      - expr: '.data.offeredOrOnly == true'
        check: the credentials are offered, or are the only ones
      - expr: '.data.signsInWithIt == true'
        check: the sign-in uses this app's client ID
```
