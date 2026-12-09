---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see \"{entity}\" in the card preview"
---

# Verification: The preview shows the new light

The card editor's live preview shows the light now chosen.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboard-editor-preview-shows
operations:
  - call:
      surface: web
      module: dashboard-editor
      verb: previewShows
    body:
      entity: $ENTITY
    assert:
      - expr: '.data.shows == true'
        check: the preview shows the light the owner picked
```
