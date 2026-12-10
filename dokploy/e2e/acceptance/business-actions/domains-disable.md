---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} disables the domain \"{host}\" of \"{service}\""
---

# Business Action: Switch a domain off

The domain's card: its switch, off. The domain stays in the list.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: domains-disable
operations:
  - call:
      surface: web
      module: domains
      verb: disable
    body:
      service: $SERVICE
      host: $HOST
    assert:
      - expr: '.data.switched == true'
        check: the domain's switch shows off
```
