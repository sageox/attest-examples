---
doc-audience: human
status: validated
aliases:
  primary:
    - "the user \"{user_name}\" opens {screen}"
---

# Business Action: The user opens a screen

Opens the screen at its address, as a bookmark would, and records what Home Assistant did, exactly as the shared "opens <Screen>" step does for a persona.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: users-user-opens-a-screen
operations:
  - call:
      surface: web
      module: users
      verb: userOpens
    body:
      screen: $SCREEN
    assert:
      - expr: '.data.answered == true'
        check: Home Assistant answered by showing the screen or by refusing it
```
