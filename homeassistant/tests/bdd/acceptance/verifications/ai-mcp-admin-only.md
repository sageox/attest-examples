---
doc-audience: human
status: validated
aliases:
  verification:
    - "only administrator accounts should be allowed to connect to the Model Context Protocol server"
---

# Verification: Only administrators may connect

The server's options (Configure, on the main address) show "Require an
administrator account" turned on. The options close without saving.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: ai-mcp-admin-only
operations:
  - call:
      surface: web
      module: ai
      verb: adminOnly
    assert:
      - expr: '.data.optionShown == true'
        check: the server options show who may connect
      - expr: '.data.adminRequired == true'
        check: only administrator accounts may connect
```
