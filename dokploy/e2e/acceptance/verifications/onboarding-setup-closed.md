---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should be sent to sign in instead of being offered the setup"
---

# Verification: The setup page is closed once an owner exists

Once someone has set the server up, a stranger who opens `/register` gets the
sign-in page, not a form that would make them an admin.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: onboarding-setup-closed
operations:
  - call:
      surface: web
      module: onboarding
      verb: revisitRegister
    assert:
      - expr: '.data.setupOffered == false'
        check: nobody else can claim the server after its owner registered
      - expr: '.data.signInShown == true'
        check: a returning visitor is offered the sign-in page instead
```
