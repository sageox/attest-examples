---
doc-audience: human
status: validated
aliases:
  primary:
    - "Jordan asks Assist \"{sentence}\" using the names set up in this scenario"
---

# Business Action: Ask Assist using the scenario names

Ask Assist using the scenario names. Built for the docs scenarios in voice-presence.docs.feature.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: voice-presence-asks-naming
operations:
  - call:
      surface: web
      module: voice-presence
      verb: asksAssistNamingThings
    body:
      sentence: $SENTENCE
    assert:
      - expr: '.data.answered == true'
        check: Assist answered
```
