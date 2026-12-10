---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see \"{title}\" playing in the browser"
---

# Verification: The file plays in the browser

The bar at the bottom names the file and offers Pause: the browser is playing it.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: media-browser-playing-in-browser
operations:
  - call:
      surface: web
      module: media-browser
      verb: playingInBrowser
    body:
      title: $TITLE
    assert:
      - expr: '.data.shown == true'
        check: the bar names the file
      - expr: '.data.playing == true'
        check: the browser is playing it
```
