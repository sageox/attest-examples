---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the page \"{title}\" open inside Home Assistant"
---

# Verification: The web page opens inside Home Assistant

The page is shown in a frame, with Home Assistant's sidebar and the page's name around it.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboards-admin-web-page-shown
operations:
  - call:
      surface: web
      module: dashboards-admin
      verb: webPageShown
    body:
      title: $TITLE
    assert:
      - expr: '.data.framed == true'
        check: the web page is loaded in a frame
      - expr: '.data.insideHomeAssistant == true'
        check: it opened inside Home Assistant, not in a new window
```
