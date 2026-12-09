---
doc-audience: human
status: validated
aliases:
  verification:
    - "the photo should still be the background of the dashboard \"{title}\" after the restart"
---

# Verification: The background survives a restart

Opens the dashboard afresh after the restart and looks for the uploaded picture behind the view.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboard-cards-background-after-restart
operations:
  - call:
      surface: web
      module: dashboard-cards
      verb: backgroundShown
    body:
      title: $TITLE
    assert:
      - expr: '.data.shown == true'
        check: the background was kept, not just shown until the restart
```
