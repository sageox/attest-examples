---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should be able to download the log lines the integration logs captured"
---

# Verification: The captured lines download

The dialog's Download, then the saved file: it holds the lines the dialog showed.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: integrations-download-captured
operations:
  - call:
      surface: web
      module: integrations
      verb: downloadCaptured
    assert:
      - expr: '.data.downloaded == true'
        check: the browser saved a log file
      - expr: '.data.holdsShown == true'
        check: the file holds the lines the dialog showed
```
