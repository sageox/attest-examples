---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} waits for the sign-in ban to be lifted"
---

# Business Action: Wait for the sign-in ban to be lifted

Keeps loading the sign-in page, as a person retries, until Home Assistant
serves it again: the prepared automation emptied ip_bans.yaml and restarted
Home Assistant.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: login-wait-for-ban-lifted
operations:
  - call:
      surface: web
      module: login
      verb: waitForLockoutLifted
    assert:
      - expr: '.data.lifted == true'
        check: the sign-in page is served again
```
