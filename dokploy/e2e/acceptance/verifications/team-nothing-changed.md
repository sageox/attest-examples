---
doc-audience: human
status: draft
aliases:
  verification:
    - "{persona} should find nothing changed on \"{screen}\""
---

# Verification: The screen does not show the change that was refused

The owner reads the screen for the specific thing the refused request tried
(the server, destination, notification or certificate by its name, or the
panel domain), both in what the server holds and on the screen once it
loaded.

**Fails when:** the server holds it or the screen shows it.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: team-nothing-changed
operations:
  - call:
      surface: web
      module: team
      verb: adminChangeShown
    body:
      screen: $SCREEN
      change: $CHANGE
      run: $RUN_ID
      scenario: $SCENARIO_ID
    assert:
      - expr: '.data.onServer == false'
        check: the server holds nothing of the refused change
      - expr: '.data.onScreen == false'
        check: the screen shows nothing of it
```
