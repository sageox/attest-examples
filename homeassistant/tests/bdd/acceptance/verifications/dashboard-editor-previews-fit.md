---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see previews of cards that fit the light \"{entity}\""
---

# Verification: Previews of cards that fit

Several suggested cards, each a live preview of the light.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboard-editor-previews-fit
operations:
  - call:
      surface: web
      module: dashboard-editor
      verb: previewsShown
    body:
      entity: $ENTITY
    assert:
      - expr: '.data.fit == true'
        check: the suggestions are previews of that light
```
