---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} deletes the photo \"{photo}\" from their media"
---

# Business Action: Delete a photo from My media

Media > My media > Manage: ticks the photo, deletes it and confirms.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: harness-input-delete-media
operations:
  - call:
      surface: web
      module: harness-input
      verb: deleteMedia
    body:
      photo: $PHOTO
    assert:
      - expr: '.data.deleted == true'
        check: the photo left My media
```
