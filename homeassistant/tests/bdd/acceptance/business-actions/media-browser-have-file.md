---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has the audio file \"{title}\" in the media folder"
---

# Business Action: An audio file in the media folder

Uploads the file to My media (Manage > Add media); the scenario deletes it at the end.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: media-browser-have-file
operations:
  - call:
      surface: web
      module: media-browser
      verb: upload
    body:
      title: $TITLE
    assert:
      - expr: '.data.listed == true'
        check: the file is in the media folder
```
