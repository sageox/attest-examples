---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} turns the preview feature \"{feature}\" off again in Labs"
---

# Business Action: Turn a preview feature off again

The feature's Disable button in Labs, then Disable in the confirmation. Passes
once the card says Enable again. Also how a scenario leaves Labs the way it
found it.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: labs-turn-off
operations:
  - call:
      surface: web
      module: labs
      verb: disable
    body:
      feature: $FEATURE
    assert:
      - expr: '.data.failure == null'
        check: Home Assistant did not report that turning the feature off failed
      - expr: '.data.disabled == true'
        check: the preview feature turned off
```
