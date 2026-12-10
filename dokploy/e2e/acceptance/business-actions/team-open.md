---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} opens \"{screen}\""
---

# Business Action: Open a screen or a project

A settings screen (Users, Profile, Web Server, Remote Servers, S3
Destinations, Notifications, Certificates) is opened by its address, the way
someone who knows the URL would; anything else is a project, opened from
Projects. Where the page lands is read by the next step: a member may be sent
elsewhere.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: team-open
operations:
  - call:
      surface: web
      module: team
      verb: open
    body:
      screen: $SCREEN
    assert:
      - expr: '.data.settled == true'
        check: the page settled somewhere
```
