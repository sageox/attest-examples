---
doc-audience: human
status: validated
aliases:
  verification:
    - "the file \"{title}\" should still be in the media folder after the reload"
---

# Verification: The file is still there after a reload

Reads My media as the reloaded page shows it.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: media-browser-file-after-reload
operations:
  - call:
      surface: web
      module: media-browser
      verb: inFolder
    body:
      title: $TITLE
      inPlace: yes
    assert:
      - expr: '.data.listed == true'
        check: My media still lists the file after a reload
```
