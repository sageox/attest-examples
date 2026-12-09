---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} presses the dashboard button that runs the script \"{script}\""
---

# Business Action: Press the dashboard button

Opens the dashboard and taps the script's button.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: scripts-press-the-dashboard-button
operations:
  - call:
      surface: web
      module: scripts
      verb: pressDashboardButton
    body:
      script: $SCRIPT
    assert:
      - expr: '.data.pressed == true'
        check: the button was tapped
```
