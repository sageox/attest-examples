---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} deletes the file \"{title}\" from the media folder again"
---

# Business Action: Delete the uploaded file

My media > Manage: ticks the file this scenario uploaded, Delete 1, confirm.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: media-browser-remove-file
operations:
  - call:
      surface: web
      module: media-browser
      verb: remove
    body:
      title: $TITLE
    assert:
      - expr: '.data.removed == true'
        check: the uploaded file is gone from My media
```
