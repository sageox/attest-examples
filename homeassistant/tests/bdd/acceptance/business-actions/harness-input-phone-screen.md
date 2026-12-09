---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} looks at Home Assistant on a phone-sized screen"
---

# Business Action: Use a phone-sized screen

Shows the page at 390 x 844 CSS pixels, a phone held upright.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: harness-input-phone-screen
operations:
  - call:
      surface: web
      module: harness-input
      verb: phoneScreen
    assert:
      - expr: '.data.width == 390'
        check: the page is as wide as a phone
```
