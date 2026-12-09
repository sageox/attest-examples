---
doc-audience: human
status: validated
aliases:
  verification:
    - "the sidebar should show the new picture and the name \"{display_name}\" right away"
---

# Verification: The sidebar shows the new name and picture

Reads the page in place: the sidebar's own entry for this person shows the new name and a picture that was not there before, with no reload.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: profile-sidebar-shows-name-and-picture
operations:
  - call:
      surface: web
      module: profile
      verb: sidebarShows
    assert:
      - expr: '.data.named == true'
        check: the sidebar shows the new name
      - expr: '.data.newPicture == true'
        check: the sidebar shows the new picture
```
