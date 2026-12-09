---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} searches for the home address \"{address}\" and picks the first place found"
---

# Business Action: Search for the home address during onboarding

On Home location, types the address into the search field, searches, and
keeps the first place found. Home Assistant takes the home's country from that
place; when the browser also gives it a time zone it skips its country
question, otherwise the suggested country is kept. The search goes from the
browser to OpenStreetMap, as it does for a person.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: onboarding-search-home-address
operations:
  - call:
      surface: web
      module: onboarding
      verb: searchHomeAddress
    body:
      address: $ADDRESS
    assert:
      - expr: '.data.found == true'
        check: searching for the address found a place to put the home
```
