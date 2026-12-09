---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has the network speaker \"{speaker}\" set up in Home Assistant"
---

# Business Action: A network speaker, set up

Unless Home Assistant has it already: Settings > Devices & services shows the speaker under Discovered (the suite's DLNA renderer, ha/compose.yaml `dlna-renderer`, announcing itself on the network); Add, then each setup step confirmed. Done when Home Assistant reports the speaker as a media player that is reachable.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: media-browser-set-up-speaker
operations:
  - call:
      surface: web
      module: media-browser
      verb: setUpSpeaker
    body:
      speaker: $SPEAKER
    assert:
      - expr: '.data.ready == true'
        check: Home Assistant has the speaker and can reach it
```
