---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} turns {preview_state} the \"{feature}\" preview in Labs"
---

# Business Action: Switch a Labs preview

Settings > System > Labs: Enable or Disable the named preview and confirm. The optional backup before enabling is left off (Backups has its own scenario). `preview_state` is `on` or `off`.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: settings-switch-a-labs-preview
operations:
  - call:
      surface: web
      module: settings
      verb: setPreview
    body:
      feature: $FEATURE
      state: $PREVIEW_STATE
    assert:
      - expr: '.data.switched == true'
        check: the preview is now in the state the owner chose
```
