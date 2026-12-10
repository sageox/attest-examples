---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should still see the domain \"{host}\" on \"{service}\", switched off"
---

# Verification: The domain is kept, switched off

Opens the service's Domains tab afresh and reads the domain's switch.

**Fails when:** the domain is missing, or its switch shows on again after the
page loads.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: domains-listed-off
operations:
  - call:
      surface: web
      module: domains
      verb: listing
    body:
      service: $SERVICE
      host: $HOST
    assert:
      - expr: '.data.listed == true'
        check: the switched-off domain is still listed
      - expr: '.data.state == "off"'
        check: its switch still shows off after a reload
```
