---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} removes \"{repository}\" from the Marketplace"
---

# Business Action: Start removing a repository

The repository menu's Uninstall. What Home Assistant answers is judged by the
next step.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: marketplace-remove
operations:
  - call:
      surface: web
      module: marketplace
      verb: remove
    body:
      repository: $REPOSITORY
    assert:
      - expr: '.data.asked == true'
        check: they asked to uninstall it
```
