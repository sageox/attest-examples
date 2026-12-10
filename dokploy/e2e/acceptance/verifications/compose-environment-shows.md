---
doc-audience: human
status: draft
aliases:
  verification:
    - "{persona} should see \"{name}\" set to \"{value}\" in the environment of \"{service}\""
---

# Verification: The Environment tab still shows the variable

Opens the service fresh and reads its Environment tab's editor: the line
for the variable holds exactly what was saved.

**Fails when:** the line is missing or holds another value, so the save did
not stick. Expect a different value to watch it fail.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: compose-environment-shows
operations:
  - call:
      surface: web
      module: compose
      verb: environmentShows
    body:
      service: $SERVICE
      name: $NAME
      value: $VALUE
    assert:
      - expr: '.data.matches == true'
        check: the saved value is still there
```
