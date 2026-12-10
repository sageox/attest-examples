---
doc-audience: human
status: validated
aliases:
  verification:
    - "the dashboard \"{item}\" should still be in the sidebar after the restart"
---

# Verification: Still in the sidebar after a restart

After Home Assistant came back, a fresh load still lists the dashboard in the sidebar.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: sidebar-still-shows-after-restart
operations:
  - call:
      surface: web
      module: sidebar
      verb: shows
    body:
      names:
        - $ITEM
    assert:
      - expr: '.data.allShown == true'
        check: the sidebar choice survived the restart
```
