---
doc-audience: human
status: validated
aliases:
  verification:
    - "Home Assistant should report \"{option}\" for the \"{device_name}\""
---

# Verification: The option Home Assistant reports

Reads the select entity the way Home Assistant itself reports it (REST, read-only), waiting up to 10 s for the change to land.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: devices-reports-option
operations:
  - call:
      surface: web
      module: devices
      verb: reportsOption
    body:
      device: $DEVICE_NAME
      option: $OPTION
    assert:
      - expr: '.data.found == true'
        check: Home Assistant has a select with that name
      - expr: '.data.matches == true'
        check: Home Assistant reports the option picked on the device page
```
