---
doc-audience: human
status: validated
aliases:
  verification:
    - "the speaker \"{speaker}\" should be playing \"{title}\" in Home Assistant"
---

# Verification: The speaker plays the file

Home Assistant reports the speaker playing, with the file as what it plays.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: media-browser-speaker-playing
operations:
  - call:
      surface: web
      module: media-browser
      verb: speakerPlaying
    body:
      speaker: $SPEAKER
      title: $TITLE
    assert:
      - expr: '.data.playingIt == true'
        check: Home Assistant reports the speaker playing the file
```
