---
doc-audience: human
status: validated
aliases:
  verification:
    - "the user \"{user_name}\" should be able to open the settings pages"
---

# Verification: An administrator can open Settings

The user signs in and opens a Settings page (Integrations); it draws for them. The owner then signs back in.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: users-can-open-settings
operations:
  - call:
      surface: web
      module: users
      verb: canOpenSettings
    body:
      name: $USER_NAME
    assert:
      - expr: '.data.signedIn == true'
        check: the user could sign in
      - expr: '.data.opened == true'
        check: the settings pages open for them now
```
