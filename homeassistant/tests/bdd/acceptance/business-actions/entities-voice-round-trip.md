---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} looks at its voice assistant settings and comes back"
---

# Business Action: Visit the voice assistant settings and come back

Opens Voice assistants from the entity's settings, then goes back; the unsaved name must still be in the form.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: entities-voice-round-trip
operations:
  - call:
      surface: web
      module: entities
      verb: voiceRoundTrip
    assert:
      - expr: '.data.back == true'
        check: the settings are showing again
      - expr: '.data.nameKept == true'
        check: the unsaved new name survived the visit
```
