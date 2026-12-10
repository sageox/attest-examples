---
doc-audience: human
status: validated
aliases:
  verification:
    - "Assist's reply should name the album \"{album}\" and the artist \"{artist}\""
---

# Verification: Assist names what it heard

Assist names what it heard. Built for the docs scenarios in voice-presence.docs.feature.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: voice-presence-reply-names-album
operations:
  - call:
      surface: web
      module: voice-presence
      verb: assistNamed
    body:
      album: $ALBUM
      artist: $ARTIST
    assert:
      - expr: '.data.answered == true'
        check: Assist answered
      - expr: '.data.refused == false'
        check: Assist did not refuse the sentence
      - expr: '.data.namesAlbum == true'
        check: the reply names the album the person said
      - expr: '.data.namesArtist == true'
        check: the reply names the artist the person said
```
