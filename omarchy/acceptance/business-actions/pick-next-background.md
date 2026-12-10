---
aliases:
  primary:
    - "{persona} picks the next background in the background switcher"
---

# Pick the next background

Ada opens the background switcher, moves one background to the right and
applies it. The step exports the name of the background she picked, for the
Then step to compare with what Omarchy reports.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: pick-next-background
operations:
  - call: { surface: desktop, module: background, verb: pickNext }
    assert:
      - expr: '.data.different == true'
        check: The background she picked is not the one she had
    exports:
      PICKED: .data.picked
```
