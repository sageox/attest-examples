---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see a live preview of the sensor's value matching the number of lights on right now"
---

# Verification: The live preview matches the lights on now

Reads the preview under the form and the number of lights on, in the same instant (other scenarios share these lights), until they agree.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: helpers-preview-matches
operations:
  - call:
      surface: web
      module: helpers
      verb: previewMatches
    assert:
      - expr: '.data.matches == true'
        check: the preview shows how many lights are on
```
