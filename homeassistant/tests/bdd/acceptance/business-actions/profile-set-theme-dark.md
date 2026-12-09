---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} sets their theme to dark"
---

# Business Action: Set their theme to dark

Profile > the theme's mode: Dark.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: profile-set-theme-dark
operations:
  - call:
      surface: web
      module: profile
      verb: setThemeMode
    body:
      mode: "dark"
    assert:
      - expr: '.data.set == true'
        check: Home Assistant switched to dark mode
```
