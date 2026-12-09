---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the notifications"
---

# Business Action: Open the notifications

Notifications, at the bottom of the sidebar.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: notifications-open-the-notifications
operations:
  - call:
      surface: web
      module: notifications
      verb: open
    assert:
      - expr: '.data.open == true'
        check: the notifications opened
```
