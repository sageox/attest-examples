---
aliases:
  verification:
    - "{persona} finds a picture of the window in her screenshots folder"
---

# The screenshot is in the screenshots folder

Ada's screenshots folder holds one picture: a PNG exactly the size
Hyprland gives the window she captured. The verdict comes from the file.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: screenshot-saved
operations:
  - call: { surface: desktop, module: capture, verb: saved }
    assert:
      - expr: '.data.pictures == 1'
        check: The folder holds one picture
      - expr: '.data.png == true'
        check: It is a PNG
      - expr: '.data.windowSized == true'
        check: It is exactly the size of the window
```
