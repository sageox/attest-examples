---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} changes their display name to \"{display_name}\""
---

# Business Action: Change their own name

Profile > Edit profile: the name field, then Save. The name gets a per-run tag, since accounts of earlier runs stay on the shared instance.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: profile-change-display-name
operations:
  - call:
      surface: web
      module: profile
      verb: changeDisplayName
    body:
      name: $DISPLAY_NAME
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the new name
```
