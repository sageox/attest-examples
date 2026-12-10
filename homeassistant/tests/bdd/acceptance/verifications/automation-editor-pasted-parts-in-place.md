---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the pasted start under \"When\" and the pasted step under \"Then do\", not everything inside the steps"
---

# Verification: The pasted parts landed in their places

The visual editor shows the sunset trigger under When and the light step under Then do. frontend#53159 put the whole pasted automation inside the steps.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: automation-editor-pasted-parts-in-place
operations:
  - call:
      surface: web
      module: automations
      verb: pastedPlaces
    body:
      start: "When the sun sets"
      step: "Turn on light"
    assert:
      - expr: '.data.startUnderWhen == true'
        check: the pasted start is under When
      - expr: '.data.stepUnderThenDo == true'
        check: the pasted step is under Then do
```
