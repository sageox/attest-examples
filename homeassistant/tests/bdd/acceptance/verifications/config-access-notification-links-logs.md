---
doc-audience: human
status: draft
aliases:
  verification:
    - "{persona} should get the notification \"{title}\" that links to the logs"
---

# Verification: A notification that links to the logs

The sidebar's notifications hold one with that title, and it links to
Settings > System > Logs.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: config-access-notification-links-logs
operations:
  - call:
      surface: web
      module: config-access
      verb: notificationPointsToLogs
    body:
      title: $TITLE
    assert:
      - expr: '.data.shown == true'
        check: "the notification is there"
      - expr: '.data.linksToLogs == true'
        check: "it links to the logs"
```
