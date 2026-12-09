---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} plays \"{title}\" from My media on the speaker \"{speaker}\""
---

# Business Action: Play a file from My media on a speaker

In Media, the bar's player button set to the speaker; then My media (choosing a player shows what it can browse from the top again) and the file pressed, which plays it there.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: media-browser-play-from-my-media-on-speaker
operations:
  - call:
      surface: web
      module: media-browser
      verb: playFromMyMediaOnSpeaker
    body:
      title: $TITLE
      speaker: $SPEAKER
    assert:
      - expr: '.data.chosen == true'
        check: the speaker became the player
```
