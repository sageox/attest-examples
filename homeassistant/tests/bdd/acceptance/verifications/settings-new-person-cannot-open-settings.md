---
doc-audience: human
status: validated
aliases:
  verification:
    - "the new person should be greeted by name, with no way into Settings"
---

# Verification: A member uses the home but cannot open Settings

The member lands on the Overview greeted by their name. Settings is not in their sidebar, and following a link to a Settings page sends them back home instead of opening it.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: settings-new-person-cannot-open-settings
operations:
  - call:
      surface: web
      module: settings
      verb: memberView
    assert:
      - expr: '.data.greetedByName == true'
        check: the member is greeted by their own name
      - expr: '.data.settingsInSidebar == false'
        check: Settings is not offered to a member without admin rights
      - expr: '.data.settingsRefused == true'
        check: a direct link to a Settings page does not open it for a member
```
