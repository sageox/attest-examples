---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} dismisses the notification \"{title}\""
---

# Business Action: Dismiss a notification

That notification's own Dismiss button.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: notifications-dismiss-a-notification
operations:
  - call:
      surface: web
      module: notifications
      verb: dismiss
    body:
      title: $TITLE
    assert:
      - expr: '.data.dismissed == true'
        check: Dismiss was pressed on that notification
```
