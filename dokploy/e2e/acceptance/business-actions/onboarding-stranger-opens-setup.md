---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the setup page of that Dokploy"
---

# Business Action: A stranger opens the setup page

A different browser, with no account, opening `/register` on the instance the
scenario's owner just set up.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: onboarding-stranger-opens-setup
operations:
  - call:
      surface: web
      module: onboarding
      verb: revisitRegister
    assert:
      - expr: '.data.signInShown == true'
        check: the page settled on something a visitor can read
```
