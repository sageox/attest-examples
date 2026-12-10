---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the preview drop to the new number of lights on, without leaving the form, once the \"{light}\" is off"
---

# Verification: The live preview follows a change

With the form still open, waits for the light to be off and the preview to have changed to the number of lights on now, read together.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: helpers-preview-follows
operations:
  - call:
      surface: web
      module: helpers
      verb: previewMatches
    body:
      light: $LIGHT
      off: yes
    assert:
      - expr: '.data.matches == true'
        check: the preview followed the light going off
      - expr: '.data.formOpen == true'
        check: the form never closed
```
