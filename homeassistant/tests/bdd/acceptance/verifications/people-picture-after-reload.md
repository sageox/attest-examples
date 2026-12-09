---
doc-audience: human
status: validated
aliases:
  verification:
    - "the picture of the person \"{person_name}\" should still be shown after the reload"
---

# Verification: The picture survives a reload

Reads the reloaded People list without leaving it.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: people-picture-after-reload
operations:
  - call:
      surface: web
      module: people
      verb: pictureShown
    body:
      name: $PERSON_NAME
      how: after-reload
    assert:
      - expr: '.data.shown == true'
        check: the picture is still there after the reload
```
