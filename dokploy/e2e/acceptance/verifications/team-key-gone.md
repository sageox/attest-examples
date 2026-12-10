---
doc-audience: human
status: draft
aliases:
  verification:
    - "{persona} should no longer see \"{key}\" among the API/CLI keys after a reload"
---

# Verification: The deleted key stays gone

**Fails when:** the key's card is back after Profile loads again.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: team-key-gone
operations:
  - call:
      surface: web
      module: team
      verb: keyListed
    body:
      key: $KEY
      reload: true
    assert:
      - expr: '.data.listed == false'
        check: the deleted key is not listed after a reload
```
