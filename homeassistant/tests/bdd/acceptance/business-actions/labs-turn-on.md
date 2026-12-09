---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} turns on the preview feature \"{feature}\" in Labs, choosing to make a backup first"
---

# Business Action: Turn on a preview feature

The feature's Enable button in Labs, then Enable in the dialog that follows,
with HA's "create a backup before enabling" switch turned on. Passes once the
feature's card says Disable. If HA cannot turn it on, its toast says why and
the step reports it.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: labs-turn-on
operations:
  - call:
      surface: web
      module: labs
      verb: enable
    body:
      feature: $FEATURE
      backup: "yes"
    assert:
      - expr: '.data.failure == null'
        check: Home Assistant did not report that turning the feature on failed
      - expr: '.data.enabled == true'
        check: the preview feature turned on
```
