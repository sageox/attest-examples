---
doc-audience: human
status: validated
aliases:
  primary:
    - "the new person changes their own name to \"{new_name}\""
---

# Business Action: The new person changes their own name

Profile > Edit profile, without asking an administrator (the 2026.10 profile page).

```yaml runspec=primary
version: 2
source:
  kind: action
  id: settings-new-person-renames-themselves
operations:
  - call:
      surface: web
      module: settings
      verb: renameOwnProfile
    body:
      name: $NEW_NAME
    assert:
      - expr: '.data.saved == true'
        check: the profile accepted their new name
```
