---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see on About the version of Home Assistant that is running"
---

# Verification: About names the running version

The Core version About shows is the version Home Assistant itself reports over
its API.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: about-version
operations:
  - call:
      surface: web
      module: about
      verb: version
    assert:
      - expr: '.data.matches == true'
        check: About shows the version of Home Assistant that is running
```
