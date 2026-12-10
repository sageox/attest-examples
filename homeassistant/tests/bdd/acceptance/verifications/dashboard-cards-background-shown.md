---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the photo as the background of the dashboard \"{title}\""
---

# Verification: The photo is the background

Opens the dashboard afresh and looks for the uploaded picture drawn behind the view.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboard-cards-background-shown
operations:
  - call:
      surface: web
      module: dashboard-cards
      verb: backgroundShown
    body:
      title: $TITLE
    assert:
      - expr: '.data.shown == true'
        check: the photo is drawn behind the cards
```
