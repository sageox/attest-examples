---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} has a link to a shared blueprint named \"{blueprint}\""
---

# Business Action: Have a link to a shared blueprint

This run's own link to the blueprint fixture with that name, served by the suite's blueprints web server (never the internet).

```yaml runspec=primary
version: 2
source:
  kind: action
  id: blueprints-have-a-link
operations:
  - call:
      surface: web
      module: automations
      verb: blueprintLinkFor
    body:
      name: $BLUEPRINT
    assert:
      - expr: '.data.link != null'
        check: there is a link
```
