---
doc-audience: human
status: validated
aliases:
  verification:
    - "the reconnecting message should be gone"
---

# Verification: The reconnecting notice is gone

The "Connection lost. Reconnecting…" notice cleared once Home Assistant was back.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: system-restart-reconnecting-gone
operations:
  - call:
      surface: web
      module: system-restart
      verb: reconnectingGone
    assert:
      - expr: '.data.gone == true'
        check: the reconnecting notice cleared
```
