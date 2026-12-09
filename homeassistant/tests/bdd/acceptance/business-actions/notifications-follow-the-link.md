---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} follows the link in the notification \"{title}\""
---

# Business Action: Follow the link in a notification

The link in that notification's message.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: notifications-follow-the-link
operations:
  - call:
      surface: web
      module: notifications
      verb: followLink
    body:
      title: $TITLE
    assert:
      - expr: '.data.followed == true'
        check: the link was followed
```
