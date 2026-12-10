---
doc-audience: human
status: validated
aliases:
  primary:
    - "Jordan has a person named \"{person}\" followed by the tracker \"{first}\""
---

# Business Action: A person followed by one tracker

A person followed by one tracker. Built for the docs scenarios in voice-presence.docs.feature.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: voice-presence-person-one-tracker
operations:
  - call:
      surface: web
      module: voice-presence
      verb: personFollowing
    body:
      person: $PERSON
      first: $FIRST
    assert:
      - expr: '.data.added == true'
        check: the person is listed in People
      - expr: '.data.tracked == 1'
        check: the tracker was added to the person
```
