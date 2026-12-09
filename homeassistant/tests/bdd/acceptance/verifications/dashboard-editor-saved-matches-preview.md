---
doc-audience: human
status: validated
aliases:
  verification:
    - "the saved card for \"{entity}\" should look the same as its preview"
---

# Verification: The saved card matches its preview

The tile on the dashboard shows the same name and state the preview showed.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboard-editor-saved-matches-preview
operations:
  - call:
      surface: web
      module: dashboard-editor
      verb: savedMatchesPreview
    body:
      entity: $ENTITY
    assert:
      - expr: '.data.same == true'
        check: what was saved looks like what was previewed
```
