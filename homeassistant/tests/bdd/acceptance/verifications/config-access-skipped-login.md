---
doc-audience: human
status: draft
aliases:
  verification:
    - "{persona} should land on the dashboard without signing in"
---

# Verification: Let in without signing in

After logging out, Home Assistant brought them straight back to the
dashboard: no form was shown to fill in.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: config-access-skipped-login
operations:
  - call:
      surface: web
      module: config-access
      verb: afterLogOut
    assert:
      - expr: '.data.signedInWithoutAsking == true'
        check: "Home Assistant skipped the login on the home network"
```
