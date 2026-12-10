---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} plays \"{title}\" on the speaker \"{speaker}\""
---

# Business Action: Play a file on a speaker

Picks the speaker from the bar's player button, then presses the file in My media.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: media-browser-play-on-speaker
operations:
  - call:
      surface: web
      module: media-browser
      verb: playOnSpeaker
    body:
      title: $TITLE
      speaker: $SPEAKER
    assert:
      - expr: '.data.chosen == true'
        check: the speaker became the player
```
