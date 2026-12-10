---
aliases:
  verification:
    - "{persona}'s desktop uses the \"{theme}\" theme"
---

# The desktop uses a theme

Omarchy reports the theme as current, the menu and the theme picker are gone,
and a screenshot shows the restyled desktop with the Calculator on it. The
verdict comes from Omarchy's state; the screenshot is evidence for a human.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: desktop-theme
operations:
  - call: { surface: desktop, module: theme, verb: current }
    body:
      theme: $THEME
    assert:
      - expr: '.data.current == $THEME'
        check: Omarchy reports the theme as current
      - expr: '.data.menuOpen == false'
        check: The Omarchy menu is closed
      - expr: '.data.pickerOpen == false'
        check: The theme picker is closed
      - expr: '.data.windows == 1'
        check: The Calculator is still the only window
      - expr: '.data.captured == true'
        check: A screenshot of the restyled desktop was kept
```
