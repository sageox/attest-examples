---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} adds a web page named \"{title}\" at the address \"{address}\" to the sidebar"
---

# Business Action: Add a web page to the sidebar

Settings > Dashboards > Add dashboard > Webpage: the address first, then the name, kept in the sidebar.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboards-admin-add-web-page
operations:
  - call:
      surface: web
      module: dashboards-admin
      verb: addWebPage
    body:
      title: $TITLE
      address: $ADDRESS
    assert:
      - expr: '.data.created == true'
        check: the web page dashboard was created
```
