---
doc-audience: human
status: validated
aliases:
  primary:
    - "Jordan has a person named \"{person}\" followed by the trackers \"{first}\" and \"{second}\""
---

# Business Action: A person followed by two trackers

A person followed by two trackers. Built for the docs scenarios in voice-presence.docs.feature.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: voice-presence-person-two-trackers
operations:
  - call:
      surface: web
      module: voice-presence
      verb: personFollowing
    body:
      person: $PERSON
      first: $FIRST
      second: $SECOND
    assert:
      - expr: '.data.added == true'
        check: the person is listed in People
      - expr: '.data.tracked == 2'
        check: both trackers were added to the person
```
