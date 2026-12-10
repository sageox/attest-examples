---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} follows a My Home Assistant link to the {page} page"
---

# Business Action: Follow a My Home Assistant link

Opens the address a My Home Assistant link (my.home-assistant.io/redirect/...)
forwards a reader to on their own Home Assistant, and waits for it to forward
to the page it names.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: my-links-follow
operations:
  - call:
      surface: web
      module: my-links
      verb: follow
    body:
      page: $PAGE
    assert:
      - expr: '.data.forwarded == true'
        check: the My link forwarded somewhere in their own Home Assistant
```
