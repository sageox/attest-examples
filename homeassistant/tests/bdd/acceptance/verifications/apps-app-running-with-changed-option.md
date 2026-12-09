---
doc-audience: human
status: validated
aliases:
  verification:
    - "the app \"{app}\" should be running with the changed option"
---

# Verification: The app runs with the changed option

After a fresh load the app runs and its Configuration shows the option's new
value.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: apps-app-running-with-changed-option
operations:
  - call:
      surface: web
      module: apps
      verb: runningWithChangedOption
    body:
      app: $APP
    assert:
      - expr: '.data.running == true'
        check: the app runs after the restart
      - expr: '.data.optionKept == true'
        check: the option kept its new value
```
