---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} browses the media folder and plays \"{title}\" in the browser"
---

# Business Action: Play a file in the browser

Opens My media and, with Web browser as the player, presses the file.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: media-browser-play-in-browser
operations:
  - call:
      surface: web
      module: media-browser
      verb: playInBrowser
    body:
      title: $TITLE
    assert:
      - expr: '.data.pressed == true'
        check: the file was pressed with the web browser as the player
```
