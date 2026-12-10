---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the file \"{title}\" in the media folder"
---

# Verification: The file is in the media folder

Opens My media afresh and finds the file.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: media-browser-file-in-folder
operations:
  - call:
      surface: web
      module: media-browser
      verb: inFolder
    body:
      title: $TITLE
      inPlace: no
    assert:
      - expr: '.data.listed == true'
        check: My media lists the file
```
