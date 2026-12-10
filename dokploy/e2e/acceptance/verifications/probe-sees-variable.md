---
doc-audience: human
status: validated
aliases:
  verification:
    - "the app \"{service}\" should see \"{name}\" set to \"{value}\""
---

# Verification: The running app sees the variable

Reads the environment the probe's process started with, on its own domain
through the instance's Traefik. The editor showing the value is not enough:
the container must have received it.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: probe-sees-variable
operations:
  - call:
      surface: web
      module: probe
      verb: variable
    body:
      service: $SERVICE
      name: $NAME
      value: $VALUE
    assert:
      - expr: '.data.matches == true'
        check: the app received the value set in Dokploy
```
