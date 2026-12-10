---
doc-audience: human
status: validated
aliases:
  fast:
    - "Home Assistant has raised a notification titled \"{title}\" that points to Devices & services"
---

# Business Action: Home Assistant raises a notification that points somewhere

A notification whose message links to Settings > Devices & services, the way integrations point at the page that fixes a problem.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: notifications-raise-a-notification-with-a-link
operations:
  - call:
      surface: web
      module: notifications
      verb: raise
    body:
      title: $TITLE
      link: "/config/integrations/dashboard"
      linkText: "Devices & services"
    assert:
      - expr: '.data.raised == true'
        check: Home Assistant accepted the notification
```
