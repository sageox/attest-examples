---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should not be left on a blank page by the My Home Assistant link"
---

# Verification: Not left on a blank page

The answer to an unsupported My link is a message with a way on, a link to the
documentation and a Back button, not an empty screen.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: my-links-not-blank
operations:
  - call:
      surface: web
      module: my-links
      verb: unsupportedShown
    assert:
      - expr: '.data.blank == false'
        check: the screen says something
      - expr: '.data.wayOn == true'
        check: the screen offers a way on, documentation and Back
```
