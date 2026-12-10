---
doc-audience: human
status: validated
aliases:
  primary:
    - "Jordan asks Assist \"{sentence}\" meant for the automation \"{automation}\""
---

# Business Action: Ask Assist a sentence meant for the automation

Ask Assist a sentence meant for the automation. Built for the docs scenarios in voice-presence.docs.feature.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: voice-presence-asks-for-automation
operations:
  - call:
      surface: web
      module: voice-presence
      verb: asksForAutomation
    body:
      sentence: $SENTENCE
      automation: $AUTOMATION
    assert:
      - expr: '.data.answered == true'
        check: Assist answered the sentence
```
