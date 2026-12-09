---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} reloads the page"
---

# Business Action: Reload the page

A real browser reload of whatever page is showing (what F5 does), then a wait
until Home Assistant's frontend has reconnected and drawn the page again.
Use it to prove something survives a reload: a later step checks the thing
itself without navigating away.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: common-reload-the-page
operations:
  - call:
      surface: web
      module: home
      verb: reload
    assert:
      - expr: '.data.reloaded == true'
        check: the browser loaded the page afresh
      - expr: '.data.usable == true'
        check: Home Assistant drew the page again after the reload
```
