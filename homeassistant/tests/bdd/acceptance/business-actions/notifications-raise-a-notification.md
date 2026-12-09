---
doc-audience: human
status: validated
aliases:
  fast:
    - "Home Assistant has raised a notification titled \"{title}\""
---

# Business Action: Home Assistant raises a notification

Raised the way an integration or automation does it (`persistent_notification.create`, here from Tools > Actions). The title gets a per-run tag: the instance is shared.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: notifications-raise-a-notification
operations:
  - call:
      surface: web
      module: notifications
      verb: raise
    body:
      title: $TITLE
    assert:
      - expr: '.data.raised == true'
        check: Home Assistant accepted the notification
```
