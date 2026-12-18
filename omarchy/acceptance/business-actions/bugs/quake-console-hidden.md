---
aliases:
  fast:
    - "{persona} has opened and hidden the Quake console with Files in it"
---

# Start with a wide Quake console

Moving Files there first keeps the console from launching a second app. Ada opens it once at its normal width, then hides it.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: bug-quake-console-hidden
operations:
  - call: { surface: desktop, module: quake, verb: moveFiles }
    assert:
      - expr: '.data.ratio == "0:0"'
        check: The single-window layout starts unrestricted
      - expr: '.data.moved == true'
        check: Files moved to the Quake console
  - call: { surface: desktop, module: quake, verb: open }
    assert:
      - expr: '.data.shown == true'
        check: The Quake console opened
  - call: { surface: desktop, module: quake, verb: measure }
    assert:
      - expr: '.data.files == true'
        check: Files is the only tile in the visible console
      - expr: '.data.ratio == "2:1"'
        check: The console starts twice as wide as it is tall
      - expr: '.data.captured == true'
        check: A screenshot shows the original panel
  - call: { surface: desktop, module: quake, verb: hide }
    assert:
      - expr: '.data.shown == false'
        check: The Quake console is hidden
```
