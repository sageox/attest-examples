---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} turns on the preview feature \"{feature}\" in Labs"
---

# Business Action: Turn on a preview feature without a backup

The feature's Enable button in Labs, then Enable in the dialog, leaving HA's
"create a backup before enabling" switch off. Passes once the feature's card
says Disable.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: labs-turn-on-without-backup
operations:
  - call:
      surface: web
      module: labs
      verb: enable
    body:
      feature: $FEATURE
      backup: "no"
    assert:
      - expr: '.data.failure == null'
        check: Home Assistant did not report that turning the feature on failed
      - expr: '.data.enabled == true'
        check: the preview feature turned on
```
