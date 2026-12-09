---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the repair \"{title}\" at the top of Settings, without opening any other page"
---

# Verification: A repair waits at the top of Settings

Reads Settings as it is showing (no navigation): the repairs card at the top
lists the repair by its title, and the browser is still on Settings itself.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: settings-home-repair-at-the-top
operations:
  - call:
      surface: web
      module: settings-home
      verb: repairWaiting
    body:
      title: $TITLE
    assert:
      - expr: '.data.listed == true'
        check: the repair is listed on Settings itself
      - expr: '.data.onSettings == true'
        check: it showed on the Settings page, not on a page Jordan had to open
```
