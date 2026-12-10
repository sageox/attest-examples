---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} adds a button that runs the script \"{script}\" to the dashboard"
---

# Business Action: Add a button for the script to the dashboard

On the dashboard just made: Edit dashboard > menu > Raw configuration editor, a button card for the script (a tap runs it), Save, close the editor, Done. Passes once the button shows on the dashboard.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: scripts-add-a-dashboard-button
operations:
  - call:
      surface: web
      module: scripts
      verb: addButtonToDashboard
    body:
      script: $SCRIPT
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the dashboard
      - expr: '.data.shown == true'
        check: the button shows on the dashboard
```
