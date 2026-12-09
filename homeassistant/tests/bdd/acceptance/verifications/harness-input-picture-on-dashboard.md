---
doc-audience: human
status: validated
aliases:
  verification:
    - "the dashboard \"{title}\" should show the photo \"{photo}\""
---

# Verification: The photo on the dashboard

Opens the dashboard afresh and waits for the picture card to load the photo.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: harness-input-picture-on-dashboard
operations:
  - call:
      surface: web
      module: harness-input
      verb: pictureOnDashboard
    body:
      title: $TITLE
      photo: $PHOTO
    assert:
      - expr: '.data.shown == true'
        check: the dashboard shows the uploaded photo
```
