---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} follows About's link to the documentation"
---

# Business Action: Follow About's link to the documentation

The documentation link opens in a new browser tab, which this session's page
cannot follow into, so following it opens the link's own address here: the
same destination.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: about-follow-documentation
operations:
  - call:
      surface: web
      module: about
      verb: followDocumentation
    assert:
      - expr: '.data.followed != null'
        check: About offered a documentation link to follow
```
