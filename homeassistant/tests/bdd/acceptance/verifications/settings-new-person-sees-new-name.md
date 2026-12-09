---
doc-audience: human
status: validated
aliases:
  verification:
    - "the new person should see their new name on their profile and in the sidebar"
---

# Verification: Their new name shows everywhere they look

After a reload the profile page and the sidebar both show the name they chose.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: settings-new-person-sees-new-name
operations:
  - call:
      surface: web
      module: settings
      verb: ownNameShown
    assert:
      - expr: '.data.onProfile == true'
        check: the profile shows their new name after a reload
      - expr: '.data.inSidebar == true'
        check: the sidebar shows their new name
```
