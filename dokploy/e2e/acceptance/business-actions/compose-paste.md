---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} pastes the compose file \"{file}\" into \"{service}\""
    - "{persona} replaces the compose file of \"{service}\" with \"{file}\""
---

# Business Action: Type a compose file into the service and save it

General tab, Raw source: the whole editor is replaced with one of the suite's
compose files (named in `drivers/web/compose.ts`), then Save. The editor is read
back before saving, so a file the editor mangled is caught here rather than as
a confusing deploy failure.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: compose-paste
operations:
  - call:
      surface: web
      module: compose
      verb: paste
    body:
      service: $SERVICE
      file: $FILE
    assert:
      - expr: '.data.typedAsWritten == true'
        check: the editor holds the compose file exactly as written
      - expr: '.data.saved == true'
        check: Dokploy confirmed the compose file was saved
```
