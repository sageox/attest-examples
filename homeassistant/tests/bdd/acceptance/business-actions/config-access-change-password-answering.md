---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} changes her password and answers {answer} when asked about logging out of all devices"
---

# Business Action: Change the password and answer the sign-out question

Profile > Security > Change password: the current password, a new one
(generated, registered private, exported for the tablet), Submit. Home
Assistant then asks "Do you want to log out from all devices?"; the answer
is Yes or No.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: config-access-change-password-answering
operations:
  - call:
      surface: web
      module: config-access
      verb: changePasswordAnswering
    body:
      answer: $ANSWER
    assert:
      - expr: '.data.asked == true'
        check: Home Assistant asked whether to log out from all devices
    exports:
      NEW_PASSWORD: { private: newPassword }
```
