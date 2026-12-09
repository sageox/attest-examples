---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should be asked for a one-time code"
---

# Verification: Asked for a one-time code

After the password, the sign-in page asks for the two-factor code instead of opening Home Assistant.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: login-asked-for-a-code
operations:
  - call:
      surface: web
      module: login
      verb: askedForCode
    assert:
      - expr: '.data.codeAsked == true'
        check: the sign-in page asks for a one-time code
      - expr: '.data.signedIn == false'
        check: Home Assistant did not open without the code
```
