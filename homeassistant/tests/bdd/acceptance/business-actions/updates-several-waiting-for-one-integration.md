---
doc-audience: human
status: validated
aliases:
  fast:
    - "several device updates are waiting for one integration"
---

# Business Action: Several updates wait for one integration

The demo integration's four installable updates, all waiting (restarting Home Assistant first if an earlier run installed any: tag the scenario @restart).

```yaml runspec=fast
version: 2
source:
  kind: action
  id: updates-several-waiting-for-one-integration
operations:
  - call:
      surface: web
      module: updates
      verb: severalWaiting
    assert:
      - expr: '.data.waiting == true'
        check: the demo's updates are all waiting
```
