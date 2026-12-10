---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see a generated host for \"{service}\" ending in \"{suffix}\""
---

# Verification: The generated host is listed

Opens the service's Domains tab afresh and looks for the host Dokploy
generated in this scenario.

**Fails when:** no host was generated, it does not end in the suffix, or it is
not in the list after the page loads.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: domains-generated-host-listed
operations:
  - call:
      surface: web
      module: domains
      verb: generatedListing
    body:
      service: $SERVICE
      suffix: $SUFFIX
    assert:
      - expr: '.data.listed == true'
        check: the generated domain is listed
      - expr: '.data.endsWithSuffix == true'
        check: the generated host has the expected ending
```
