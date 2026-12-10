---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} enables the domain \"{host}\" of \"{service}\""
---

# Business Action: Switch a domain on

The domain's card: its switch, on.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: domains-enable
operations:
  - call:
      surface: web
      module: domains
      verb: enable
    body:
      service: $SERVICE
      host: $HOST
    assert:
      - expr: '.data.switched == true'
        check: the domain's switch shows on
```
