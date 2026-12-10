---
doc-audience: human
status: validated
aliases:
  verification:
    - "the user \"{user_name}\" should be kept out of {screen} and returned to their dashboard"
---

# Verification: The user is kept out of a screen

The shared kept-out check (`home.keptOut`) for an account a scenario created: the screen never drew, and Home Assistant put them on their own dashboard.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: users-user-kept-out
operations:
  - call:
      surface: web
      module: users
      verb: userKeptOut
    body:
      screen: $SCREEN
    assert:
      - expr: '.data.contentNeverShown == true'
        check: the screen never appeared for someone without admin rights
      - expr: '.data.onDashboard == true'
        check: Home Assistant returned them to their own dashboard
```
