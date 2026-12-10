---
doc-audience: human
status: validated
aliases:
  verification:
    - "the user \"{user_name}\" should land on the Overview dashboard"
---

# Verification: The user lands on the Overview

After signing in the new account is on the Overview dashboard, greeted by its own name.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: users-user-lands-on-overview
operations:
  - call:
      surface: web
      module: users
      verb: userOnOverview
    body:
      name: $USER_NAME
    assert:
      - expr: '.data.onOverview == true'
        check: the new account lands on a dashboard
      - expr: '.data.greetedByName == true'
        check: the dashboard greets them by their own name
```
