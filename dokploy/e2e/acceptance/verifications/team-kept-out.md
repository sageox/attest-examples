---
doc-audience: human
status: draft
aliases:
  verification:
    - "{persona} should be kept out of \"{screen}\""
---

# Verification: Kept out of a settings screen

Reads where the page landed after opening the screen by its address.

**Fails when:** the page stayed on the screen's address, or shows the
screen's own content.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: team-kept-out
operations:
  - call:
      surface: web
      module: team
      verb: keptOut
    body:
      screen: $SCREEN
    assert:
      - expr: '.data.keptOut == true'
        check: the screen did not open for this persona
```
