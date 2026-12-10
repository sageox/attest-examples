---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} visits the voice assistants tab of its settings and comes back"
---

# Business Action: Look at the voice assistant settings and come back

Opens Voice assistants from the settings, then the header's back button, with the other changes still unsaved.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: more-info-visit-voice-and-back
operations:
  - call:
      surface: web
      module: more-info
      verb: visitVoiceAndBack
    assert:
      - expr: '.data.visited == true'
        check: the voice assistants page opened
      - expr: '.data.back == true'
        check: the settings came back
```
