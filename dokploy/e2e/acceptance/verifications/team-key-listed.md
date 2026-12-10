---
doc-audience: human
status: draft
aliases:
  verification:
    - "{persona} should see \"{key}\" among the API/CLI keys, with its expiry"
---

# Verification: The key is listed with its expiry

**Fails when:** API/CLI Keys has no card with that name, or its expiry badge
does not match what was chosen (one for a dated expiry, none for "Never").

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: team-key-listed
operations:
  - call:
      surface: web
      module: team
      verb: keyListed
    body:
      key: $KEY
      reload: false
    assert:
      - expr: '.data.listed == true'
        check: the key is listed
      - expr: '.data.expiryAsChosen == true'
        check: it shows the expiry it was given
```
