---
doc-audience: human
status: draft
aliases:
  verification:
    - "{persona} should be warned that the package \"{package}\" clashes with a key already in configuration.yaml"
---

# Verification: The configuration check warns about the clashing package

Reads the result of Check configuration still on screen. On 2026.11.0 a
package that repeats a key of configuration.yaml does not make the check
fail: it passes ("will not prevent Home Assistant from starting") with a
warning that names the package, the integration and the duplicate key. The
docs say packages need unique keys; this is how Home Assistant tells you.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: config-access-package-clash-warned
operations:
  - call:
      surface: web
      module: config-access
      verb: packageClashShown
    body:
      package: $PACKAGE
    assert:
      - expr: '.data.warned == true'
        check: the check shows a warning about the configuration
      - expr: '.data.namesPackage == true'
        check: the warning names the package that failed
      - expr: '.data.namesIntegration == true'
        check: the warning names the toggle helpers as the clash
      - expr: '.data.saysDuplicate == true'
        check: the warning says a key is duplicated
      - expr: '.data.passed == true'
        check: "the check does not call the configuration invalid: the package is skipped, not the restart"
```
