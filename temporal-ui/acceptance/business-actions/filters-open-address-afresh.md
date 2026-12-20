---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the list's address afresh, as a teammate following the link would"
---

# Business Action: Open the list's address afresh

Copies the list's address and opens it in a fresh page, as a teammate
given the link would. The browser's storage is cleared first, since a
teammate has none of Riley's, so only the address carries the narrowing.

**Fails when:** the address loses its narrowing on the way.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: filters-open-address-afresh
operations:
  - call:
      surface: web
      module: filters
      verb: openAddressAfresh
    assert:
      - expr: '.data.query != ""'
        check: the address held a narrowing to share
      - expr: '.data.sameAddress == true'
        check: the fresh page opened on the same narrowing
```
