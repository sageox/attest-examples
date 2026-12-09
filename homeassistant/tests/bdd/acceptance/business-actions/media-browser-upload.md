---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} uploads the file \"{title}\" to the media folder"
---

# Business Action: Upload a file to the media folder

My media > Manage > Add media, answering the computer's file chooser with the file (removing a copy an interrupted run left first).

```yaml runspec=primary
version: 2
source:
  kind: action
  id: media-browser-upload
operations:
  - call:
      surface: web
      module: media-browser
      verb: upload
    body:
      title: $TITLE
    assert:
      - expr: '.data.listed == true'
        check: Media management lists the uploaded file
```
