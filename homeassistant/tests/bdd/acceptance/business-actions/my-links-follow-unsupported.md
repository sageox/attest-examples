---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} follows a My Home Assistant link to a page this install does not have"
---

# Business Action: Follow a My link this install cannot serve

Follows the My link to the app store, which needs the Home Assistant OS
installation method; these instances are Home Assistant Container.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: my-links-follow-unsupported
operations:
  - call:
      surface: web
      module: my-links
      verb: followUnsupported
    assert:
      - expr: '.data.followed == true'
        check: Home Assistant answered the link
```
