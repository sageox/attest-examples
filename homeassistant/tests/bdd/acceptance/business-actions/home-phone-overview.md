---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the Overview on a phone-sized screen"
---

# Business Action: Open the Overview on a phone

Shows Home Assistant at a phone's size (390 x 844) and opens the Overview.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: home-phone-overview
operations:
  - call:
      surface: web
      module: overview
      verb: phoneOverview
    assert:
      - expr: '.data.width == 390'
        check: the page is phone-sized
```
