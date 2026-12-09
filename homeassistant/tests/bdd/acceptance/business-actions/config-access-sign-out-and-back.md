---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} logs out and opens Home Assistant again from the home network"
---

# Business Action: Log out and come back

Profile > Log out, confirmed, at the same browser on the home network;
what Home Assistant shows next is noted.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: config-access-sign-out-and-back
operations:
  - call:
      surface: web
      module: config-access
      verb: signOutAndComeBack
```
