---
doc-audience: human
status: draft
aliases:
  verification:
    - "the service \"{member}\" of \"{service}\" should see \"{name}\" set to \"{value}\""
---

# Verification: A compose service sees the variable

Reads the environment the service's process started with (`/env.txt`), on
the web service's own domain. A `${NAME}` inside a value is expected resolved
to that variable's value. The editor showing the value is not enough: the
container must have received it, exactly.

**Fails when:** after 90 s the container has the variable missing, unresolved
(`${BASE_URL}` left literal), escaped or quoted differently (`"pa$word#42"`,
`pa$$word#42`), or an older value. Expect a different value to watch it
fail.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: compose-service-sees-variable
operations:
  - call:
      surface: web
      module: compose
      verb: variable
    body:
      service: $SERVICE
      member: $MEMBER
      name: $NAME
      value: $VALUE
    assert:
      - expr: '.data.matches == true'
        check: the service received the value set in Dokploy
```
