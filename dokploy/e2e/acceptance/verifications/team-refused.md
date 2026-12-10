---
doc-audience: human
status: draft
aliases:
  verification:
    - "{persona} should be refused"
---

# Verification: The server refused

Judges the last request this persona sent the server directly (or with an API
key): a refusal is HTTP 401 or 403 with no result.

**Fails when:** the server answers with a result (the change or the data went
through), or the request failed for another reason: a 400 means the request
itself was wrong, a 500 that the server broke, 0 that nothing answered. None of
those is a refusal a client could act on.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: team-refused
operations:
  - call:
      surface: web
      module: team
      verb: refused
    assert:
      - expr: '.data.refused == true'
        check: the server said no, with 401 or 403 and nothing else
```
