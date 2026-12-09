---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} adds a picture card showing the photo \"{photo}\" from their computer"
---

# Business Action: Add a picture card with a photo from the computer

Add card > Picture, then the image path > My media > Manage > Add media,
which opens the file chooser; the photo comes from
`tests/bdd/acceptance/fixtures/`. Picks the uploaded photo, saves the card and
leaves edit mode.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: harness-input-add-picture-card-upload
operations:
  - call:
      surface: web
      module: harness-input
      verb: addPictureCardWithUpload
    body:
      photo: $PHOTO
    assert:
      - expr: '.data.uploaded == true'
        check: the photo was uploaded to My media
      - expr: '.data.previewed == true'
        check: the card editor previewed the photo
```
