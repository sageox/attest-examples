---
doc-audience: human
status: validated
aliases:
  fast:
    - "a network share named \"{share_name}\" is available"
---

# Business Action: A network share is available

The NAS sidecar (scripts/haos.sh) serves it; this records which share the name
means.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: storage-share-available
operations:
  - call:
      surface: web
      module: storage
      verb: shareAvailable
    body:
      name: $SHARE_NAME
    assert:
      - expr: '.data.share == "familynas"'
        check: the scenario knows which share on the NAS to use
```
