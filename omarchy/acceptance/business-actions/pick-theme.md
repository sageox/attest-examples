---
aliases:
  primary:
    - "{persona} picks the \"{theme}\" theme from the Omarchy menu"
---

# Pick a theme from the Omarchy menu

Ada opens the Omarchy menu, goes to Appearance, then Theme, and picks the
theme by its name in the theme picker. The theme must be one the picker
offers under exactly that name ("Catppuccin", not "Catppuccin Latte").

```yaml runspec=primary
version: 2
source:
  kind: action
  id: pick-theme
operations:
  - call: { surface: desktop, module: theme, verb: pickFromMenu }
    body:
      theme: $THEME
    assert:
      - expr: '.data.selected == $THEME'
        check: The theme picker offered the theme under that name, and Ada applied it
```
