---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} sets the server IP to the address this Dokploy is reached on"
---

# Business Action: Set the server IP

Web Server: Server, Update Server IP, the address the browser reaches this
Dokploy on, Update. Generated sslip.io names embed this address, and the domain
dialog itself warns that they do not work until it is set.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: domains-set-server-ip
operations:
  - call:
      surface: web
      module: domains
      verb: setServerIp
    assert:
      - expr: '.data.updated == true'
        check: Dokploy confirmed the new server IP
```
