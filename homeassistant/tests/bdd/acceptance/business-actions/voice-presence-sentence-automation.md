---
doc-audience: human
status: validated
aliases:
  primary:
    - "Jordan has an automation named \"{automation}\" that answers the sentences \"{first}\" and \"{second}\" with what it heard"
---

# Business Action: An automation with two sentence triggers

An automation with two sentence triggers. Built for the docs scenarios in voice-presence.docs.feature.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: voice-presence-sentence-automation
operations:
  - call:
      surface: web
      module: voice-presence
      verb: sentenceAutomation
    body:
      automation: $AUTOMATION
      first: $FIRST
      second: $SECOND
    assert:
      - expr: '.data.saved == true'
        check: the automation was saved
```
