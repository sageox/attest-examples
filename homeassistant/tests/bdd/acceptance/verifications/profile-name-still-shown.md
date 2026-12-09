---
doc-audience: human
status: validated
aliases:
  verification:
    - "the name \"{display_name}\" should still be shown after the reload"
---

# Verification: The name is still shown after a reload

Reads the reloaded page in place: the sidebar still shows the new name.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: profile-name-still-shown
operations:
  - call:
      surface: web
      module: profile
      verb: sidebarShows
    assert:
      - expr: '.data.named == true'
        check: the new name is still shown after the reload
```
