---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} adds the device to the dashboard \"{title}\" from its details"
---

# Business Action: Add the device to a dashboard from its details

From the open details: menu > Device info, then the device page's Add to… >
Add to a dashboard, the dashboard, Next, and Save on the device section Home
Assistant suggests.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: more-info-add-to-dashboard
operations:
  - call:
      surface: web
      module: more-info
      verb: addToDashboardFromDetails
    body:
      title: $TITLE
    assert:
      - expr: '.data.added == true'
        check: the device section was saved to the dashboard
      - expr: '.data.toast == true'
        check: Home Assistant confirmed it added the device to that dashboard
```
