---
doc-audience: human
status: draft
aliases:
  verification:
    - "{persona} should find the change on \"{screen}\""
---

# Verification: The same request works for the owner

The control for a member's refusal: the owner sent the exact request, and the
screen now shows its result. So the request was valid and the member's refusal
was about the member.

**Fails when:** the owner's request did not land either: the server does not
hold it or the screen does not show it.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: team-change-shown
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
      - expr: '.data.onServer == true'
        check: the server holds the change
      - expr: '.data.onScreen == true'
        check: the screen shows it
```
