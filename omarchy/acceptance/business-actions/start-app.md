---
aliases:
  primary:
    - "{persona} starts \"{app}\" from the app launcher"
---

# Start an app from the app launcher

Ada opens the app launcher, types the app's name and presses Enter. The
app must show a window titled exactly that name.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: start-app
operations:
  - call: { surface: desktop, module: launcher, verb: start }
    body:
      app: $APP
    assert:
      - expr: '.data.started == $APP'
        check: The app showed its window and the launcher closed
```
