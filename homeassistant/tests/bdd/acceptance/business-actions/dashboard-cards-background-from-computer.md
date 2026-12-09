---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} sets the photo \"{photo}\" from their computer as the background of the dashboard \"{title}\""
---

# Business Action: Set a photo from the computer as the background

The view's settings (the pencil on its tab) > Background > Add picture, answering the computer's file chooser with the photo, then Save. The dashboard stays in edit mode.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-cards-background-from-computer
operations:
  - call:
      surface: web
      module: dashboard-cards
      verb: backgroundFromComputer
    body:
      photo: $PHOTO
      title: $TITLE
    assert:
      - expr: '.data.previewed == true'
        check: the photo shows in the view settings once uploaded
      - expr: '.data.saved == true'
        check: the view was saved with its background
```
